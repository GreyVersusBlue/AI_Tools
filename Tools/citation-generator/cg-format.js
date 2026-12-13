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
    {n:7,full:'July',abbr:'July'},{n:8,full:'August',abbr:'Aug.'},{n:9,full:'September',abbr:'Sept.'},
    {n:10,full:'October',abbr:'Oct.'},{n:11,full:'November',abbr:'Nov.'},{n:12,full:'December',abbr:'Dec.'}
  ];

  function findMonth(v) {
    if (!v) return null;
    var s = String(v).trim().toLowerCase().replace(/\.$/, '');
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
  /* A period to close an element, unless it already ends in one ("Rivera, M.", "Example Co.")
     or in a question or exclamation mark (session 2: the old code wrote "Rivera, M.."). */
  function endDot(html) { return /[.?!]$/.test(html) ? html : html + '.'; }
  function authorMLA(str) {
    var a = parseAuthor(str);
    if (!a) return '';
    return endDot(a.org ? esc(a.name) : (a.first ? esc(a.last) + ', ' + esc(a.first) : esc(a.last)));
  }
  function authorChicago(str) { return authorMLA(str); }
  function authorAPA(str) {
    var a = parseAuthor(str);
    if (!a) return '';
    var ini = a.org ? '' : initialsOf(a.first);
    return endDot(a.org ? esc(a.name) : (ini ? esc(a.last) + ', ' + esc(ini) : esc(a.last)));
  }
  /* An editor or other contributor written first name first: "Ana Lopez" (MLA "edited by",
     Chicago "edited by"), and APA's "A. Lopez". One name, as the page supports one author. */
  function nameFirstLast(str) {
    var a = parseAuthor(str);
    if (!a) return '';
    return a.org ? esc(a.name) : esc(a.first ? a.first + ' ' + a.last : a.last);
  }
  function nameAPAEditor(str) {
    var a = parseAuthor(str);
    if (!a) return '';
    var ini = a.org ? '' : initialsOf(a.first);
    return a.org ? esc(a.name) : esc(ini ? ini + ' ' + a.last : a.last);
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
  /* Chicago's dates, as in its notes: "March 14, 2022", "September 2021" (CMOS 9.37, no comma
     between a month and a year; session 2, the old code wrote "September, 2021"), "2022". */
  function chicagoDate(f) { return noteDate(f.pubMonth, f.pubDay, f.pubYear); }
  function chicagoUpdatedDate(f) { return noteDate(f.updatedMonth, f.updatedDay, f.updatedYear); }
  /* APA 7 section 9.17: no date is "(n.d.)" (session 2; the old code left the date out). */
  function apaDateParen(f) {
    if (!f.pubYear) return '(n.d.).';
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
  function yearOnlyAPA(y) { return y ? '(' + esc(y) + ').' : '(n.d.).'; }

  /* A title closing its element. Quoted: the period goes inside the closing quotation mark,
     “Title.” (American punctuation, which MLA 9, APA 7 and CMOS 17 6.9 all use; session 2, the old
     code wrote “Title”.), and none is
     added after a title that ends in ? or !. Italic or plain: the same rule outside the title. */
  function endsTerminal(t) { return /[.?!]$/.test(String(t || '').trim()); }
  function qdot(t) { return t ? '“' + esc(t) + (endsTerminal(t) ? '' : '.') + '”' : ''; }
  function idot(t) { return t ? '<i>' + esc(t) + '</i>' + (endsTerminal(t) ? '' : '.') : ''; }
  function pdot(t) { return t ? esc(t) + (endsTerminal(t) ? '' : '.') : ''; }

  /* Title case (session 2): MLA 9 and CMOS 17 headline style for the three new types' titles,
     APA 7 section 6.17 for every title an APA in-text citation names (section 8.14: title case
     in the text even where the reference list uses sentence case). It only ever raises a
     lowercase first letter, or lowers a minor word written with a capital ("Of" -> "of"): a
     word with a capital after its first letter (iPhone, NASA, McKay) is left exactly as typed,
     so a name is never lowered. The first and the last word, and the first word after a colon
     or a dash, are always capitalized. */
  var MINOR = {
    headline: ['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'of', 'in', 'on', 'at', 'to', 'by', 'from', 'with', 'into', 'onto', 'upon', 'about', 'between', 'through', 'during', 'without', 'within', 'among', 'against', 'toward', 'towards', 'across', 'along', 'behind', 'beyond', 'via', 'per'],
    apa: ['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'as', 'at', 'by', 'in', 'of', 'off', 'on', 'per', 'to', 'up', 'via']
  };
  function titleCase(title, kind) {
    var minor = MINOR[kind === 'apa' ? 'apa' : 'headline'];
    var t = String(title || '');
    var parts = t.split(/(\s+)/), words = [];
    for (var i = 0; i < parts.length; i++) if (parts[i] && !/^\s+$/.test(parts[i])) words.push(i);
    var forceNext = true;
    for (var w = 0; w < words.length; w++) {
      var idx = words[w], word = parts[idx];
      var force = forceNext || w === words.length - 1;
      forceNext = /[:\u2014\u2013]$/.test(word) || word === '-' ;
      parts[idx] = word.split('-').map(function (piece, pi) {
        var m = /^([^A-Za-z]*)([A-Za-z][A-Za-z']*)(.*)$/.exec(piece);
        if (!m) return piece;
        var core = m[2];
        if (/[A-Z]/.test(core.slice(1))) return piece;           // iPhone, NASA, McKay: as typed
        var lower = core.toLowerCase();
        var isMinor = minor.indexOf(lower) > -1 && !(force && pi === 0);
        if (isMinor) return m[1] + lower + m[3];
        return m[1] + core.charAt(0).toUpperCase() + core.slice(1) + m[3];
      }).join('-');
    }
    return parts.join('');
  }

  var TYPES = {
    book: { label: 'Book', fields: [
      {k:'author', label:'Author', ph:'Last, First (or organization)'},
      {k:'title', label:'Book title', ph:'The giver'},
      {k:'publisher', label:'Publisher', ph:'HMH'},
      {k:'city', label:'City of publication (Chicago only, optional)', ph:'Boston'},
      {k:'year', label:'Year published', ph:'1993'},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
    ]},
    bookChapter: { label: 'Book Chapter / Essay in a Collection', fields: [
      {k:'author', label:'Chapter author', ph:'Last, First'},
      {k:'title', label:'Chapter/essay title', ph:'The Roaring Twenties'},
      {k:'container', label:'Book title', ph:'An American history reader'},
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
    /* AI-315: MLA's own Style Center gives "Interview. Conducted by …" (posts written for the eighth
       edition); Purdue OWL gives "Personal interview." No ninth-edition example settles it, so the
       entry keeps its form and the form names the other one (hint, shown under the fields). */
    interview: { label: 'Interview', hint: 'MLA: some guides, among them MLA Style Center posts written for the eighth edition, write “Interview. Conducted by Sam Lee, 3 Sept. 2024.” in place of “Personal interview.” or “Interview by Sam Lee.” Use the form your class expects.', fields: [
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
    ]},
    /* Session 2. Their titles are title-cased in MLA and Chicago and kept as typed in APA, which
       uses sentence case in the reference list; the form says so (TITLE_HINT). */
    podcast: { label: 'Podcast Episode', fields: [
      {k:'author', label:'Host (Last, First)', ph:'Rivera, Maya'},
      {k:'title', label:'Episode title', ph:'The last lighthouse'},
      {k:'container', label:'Podcast name', ph:'Coastlines'},
      {k:'season', label:'Season number, optional', ph:'2'},
      {k:'episode', label:'Episode number, optional', ph:'5'},
      {k:'publisher', label:'Network or producer, optional', ph:'Harbor Audio'},
      {k:'pub', label:'Date released', kind:'date'},
      {k:'url', label:'URL', ph:'https://'}
    ]},
    speech: { label: 'Speech or Address', fields: [
      {k:'author', label:'Speaker (Last, First)', ph:'Park, Lena'},
      {k:'title', label:'Title of the speech', ph:'Why maps matter'},
      {k:'container', label:'Event or occasion', ph:'Annual Geography Fair'},
      {k:'institution', label:'Place (building or venue), optional', ph:''},
      {k:'city', label:'City', ph:'Springfield'},
      {k:'pub', label:'Date given', kind:'date'},
      {k:'url', label:'URL of a recording, optional', ph:''}
    ]},
    poem: { label: 'Poem', fields: [
      {k:'author', label:'Poet (Last, First)', ph:''},
      {k:'title', label:'Poem title', ph:''},
      {k:'container', label:'Book or website it appears in', ph:''},
      {k:'editors', label:'Editor of the book, optional', ph:'Last, First'},
      {k:'publisher', label:'Publisher (leave blank for a website)', ph:''},
      {k:'city', label:'City of publication (Chicago only, optional)', ph:''},
      {k:'year', label:'Year', ph:''},
      {k:'pages', label:'Page or pages, optional', ph:'45'},
      {k:'url', label:'URL, if read online, optional', ph:''},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
    ]}
  };
  var TYPE_ORDER = ['book','bookChapter','magazine','newspaper','journal','website','wikipedia','encyclopedia','video','interview','image','govdoc','podcast','speech','poem'];
  var NEW_TYPES = { podcast: true, speech: true, poem: true };
  /* Session 3: shown for every type. A title typed in sentence case is right in all three styles:
     APA prints it as typed, and MLA and Chicago put every title in title case themselves. */
  var TITLE_HINT = 'Type titles in sentence case: capitalize the first word, the first word after a colon or a dash, and names. APA uses a title as you type it; MLA and Chicago capitalize the main words for you. Type the name of a magazine, newspaper, journal or website as it is written.';

  /* MLA 9 (5.95-5.98) leaves http:// and https:// off a URL; a DOI is written as a doi.org link
     and keeps its https://. Every type since session 3 (until then only the three session 2 types
     dropped it and the older ones kept the URL as typed). */
  function mlaUrl(u) {
    u = String(u || '').trim();
    if (/^https?:\/\/(dx\.)?doi\.org\//i.test(u)) return esc(u.replace(/^http:/i, 'https:'));
    return esc(u.replace(/^https?:\/\//i, ''));
  }
  /* "p. 45" or "pp. 45-47". */
  function pagesLabel(p) { p = String(p || '').trim(); return p ? (/[-–—,]/.test(p) ? 'pp. ' : 'p. ') + esc(p) : ''; }
  /* MLA and Chicago titles and the names of what holds them, in headline style (session 3: until
     then only the session 2 types were; "Tide pool" now reads "Tide Pool"). titleCase() raises a
     lowercase first letter and lowers a minor word typed with a capital ("Of" becomes "of"); a
     word with a capital after its first letter (iPhone, NASA) is left as typed. A title already in
     headline style therefore comes through unchanged, and one with a capitalized minor word does not. */
  function tc(t) { return t ? titleCase(t) : ''; }

  /* MLA 9. Session 3 (format.test.mjs, CHANGED, lists every output that moved): one container's
     elements are separated by commas and the entry ends in one period, so a URL follows the date
     or the pages after a comma, not a period; a single page is "p.", not "pp."; September is
     "Sept."; an interviewer is named first name first; and a field left blank leaves no ", ," or
     "uploaded by Unknown" behind. */
  function formatMLA(type, f) {
    var A = authorMLA(f.author), out = [];
    function add(x) { if (x && x.replace(/[.\s]/g,'')) out.push(x); }
    // "<i>Container</i>, a, b, c." with any blank part left out; no container: "a, b, c."
    function cont(container, parts) {
      var rest = joinComma(parts);
      if (container) return endDot(container + (rest ? ', ' + rest : ''));
      return rest ? endDot(rest) : '';
    }
    var url = f.url ? mlaUrl(f.url) : '';
    switch (type) {
      case 'book':
      case 'govdoc':
        add(A); add(idot(tc(f.title))); add(cont('', [r(f.publisher), r(f.year), url]));
        break;
      case 'bookChapter':
        add(A); add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container)), [f.editors ? 'edited by ' + nameFirstLast(f.editors) : '', r(f.publisher), r(f.year), pagesLabel(f.pages)]));
        break;
      case 'magazine':
      case 'newspaper':
        add(A); add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container)), [mlaDate(f), pagesLabel(f.pages), url]));
        break;
      case 'journal':
        add(A); add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container)), [f.volume ? 'vol. ' + esc(f.volume) : '', f.issue ? 'no. ' + esc(f.issue) : '', r(f.year), pagesLabel(f.pages), url]));
        break;
      case 'website':
        add(A); add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container)), [r(f.publisher), mlaDate(f), url]));
        if (f.accessYear) add('Accessed ' + mlaAccessDate(f) + '.');
        break;
      case 'wikipedia':
        add(qdot(tc(f.title)));
        add(cont(italic('Wikipedia'), ['Wikimedia Foundation', mlaUpdatedDate(f), url]));
        if (f.accessYear) add('Accessed ' + mlaAccessDate(f) + '.');
        break;
      case 'encyclopedia':
        add(A); add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container)), [f.edition ? esc(f.edition) + ' ed.' : '', r(f.year), url]));
        break;
      case 'video':
        add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container || 'YouTube')), [f.author ? 'uploaded by ' + esc(f.author) : '', mlaDate(f), url]));
        break;
      case 'interview':
        add(A); add((f.interviewer ? 'Interview by ' + nameFirstLast(f.interviewer) : 'Personal interview') + '.');
        add(mlaDate(f) ? endDot(mlaDate(f)) : '');   // "3 Sept." already ends in its period
        break;
      case 'image':
        add(A); add(idot(tc(f.title)));
        add(cont('', [r(f.year), esc(f.institution), esc(f.city), url]));
        break;
      /* Session 2. The podcast and speech forms are the spec's goldens (MLA 9's core elements in
         order: author, title of source, title of container, other contributors, version, number,
         publisher, date, location). A speech's recording is a second container, after a period. */
      case 'podcast': {
        var host = parseAuthor(f.author);
        if (host) add((host.org ? esc(host.name) : (host.first ? esc(host.last) + ', ' + esc(host.first) : esc(host.last))) + ', host.');
        add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container)), [f.season ? 'season ' + esc(f.season) : '', f.episode ? 'episode ' + esc(f.episode) : '',
          r(f.publisher), mlaDate(f), url]));
        break;
      }
      case 'speech':
        add(A); add(qdot(tc(f.title)));
        add(cont('', [esc(f.container), mlaDate(f), esc(f.institution), esc(f.city)]));
        if (url) add(url + '.');
        break;
      case 'poem':
        add(A); add(qdot(tc(f.title)));
        add(cont(italic(tc(f.container)), [f.editors ? 'edited by ' + nameFirstLast(f.editors) : '', r(f.publisher), r(f.year),
          pagesLabel(f.pages), url]));
        break;
    }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* APA 7. Session 2 changed these on purpose (format.test.mjs lists every golden output that
     moved, CHANGED): no doubled period after an initial; "(n.d.)" for a missing date (9.17);
     with no author the title takes the author's place, before the date (9.12), so no entry
     starts with a date, with "Wikipedia.", with a site's or an encyclopedia's name, or with
     "Unknown."; a book's, a video's, an image's and a webpage's title in italics (9.19, 10.2,
     10.12, 10.14, 10.16) and a site's name in roman after it; an editor as "A. Lopez (Ed.)"
     (10.3); a title ending in ? or ! gets no period after it. Titles are kept as typed (APA wants
     sentence case; TITLE_HINT tells the teacher). */
  function formatAPA(type, f) {
    var A = authorAPA(f.author), out = [];
    function add(x) { if (x && x.replace(/[.\s]/g,'')) out.push(x); }
    // The author, the date and the title; with no author the title comes first (9.12).
    function lead(date, titlePart) {
      if (A) { add(A); add(date); add(titlePart); } else if (titlePart) { add(titlePart); add(date); }
    }
    function bracket(t, desc, it) { // "Title [Video]." with the title italic or plain
      if (!t) return '';
      return (it ? '<i>' + esc(t) + '</i>' : esc(t)) + ' [' + desc + '].';
    }
    switch (type) {
      case 'book':
        lead(yearOnlyAPA(f.year), idot(f.title)); add(f.publisher ? endDot(esc(f.publisher)) : '');
        break;
      case 'bookChapter':
        lead(yearOnlyAPA(f.year), pdot(f.title));
        if (f.container) add('In ' + (f.editors ? nameAPAEditor(f.editors) + ' (Ed.), ' : '') + italic(f.container) + (f.pages ? ' (pp. ' + esc(f.pages) + ')' : '') + '.');
        add(f.publisher ? endDot(esc(f.publisher)) : '');
        break;
      case 'magazine':
      case 'newspaper':
        lead(apaDateParen(f), pdot(f.title));
        // Session 3: a blank name leaves no ", 8." behind.
        add(joinComma([italic(f.container), esc(f.pages)]) ? endDot(joinComma([italic(f.container), esc(f.pages)])) : '');
        if (f.url) add(esc(f.url));
        break;
      case 'journal':
        lead(yearOnlyAPA(f.year), pdot(f.title));
        var jv = (f.volume ? italic(f.volume) : '') + (f.issue ? '(' + esc(f.issue) + ')' : '');
        var jn = f.container ? italic(f.container) + (jv ? (f.volume ? ', ' : '') + jv : '') : jv;
        add(joinComma([jn, esc(f.pages)]) ? endDot(joinComma([jn, esc(f.pages)])) : '');
        if (f.url) add(esc(f.url));
        break;
      case 'website': {
        lead(apaDateParen(f), idot(f.title));
        // The site's name, unless it is the author's (10.16).
        var au = parseAuthor(f.author);
        var same = au && au.org && f.container && au.name.trim().toLowerCase() === String(f.container).trim().toLowerCase();
        add(f.container && !same ? endDot(esc(f.container)) : '');
        if (f.url) add(esc(f.url));
        break;
      }
      case 'wikipedia':
        add(pdot(f.title)); add(apaUpdatedParen(f)); add('In ' + italic('Wikipedia') + '.');
        if (f.url) add(esc(f.url));
        break;
      case 'encyclopedia':
        lead(yearOnlyAPA(f.year), pdot(f.title));
        if (f.container) add('In ' + italic(f.container) + (f.edition ? ' (' + esc(f.edition) + ' ed.)' : '') + '.');
        if (f.url) add(esc(f.url));
        break;
      case 'video':
        lead(apaDateParen(f), bracket(f.title, 'Video', true)); add(endDot(r(f.container || 'YouTube')));
        if (f.url) add(esc(f.url));
        break;
      case 'interview':
        var who = parseAuthor(f.author);
        add('Personal communications like interviews are not part of an APA reference list &mdash; cite them in-text only, e.g. (' + (who ? (who.org ? esc(who.name) : (initialsOf(who.first) ? esc(initialsOf(who.first)) + ' ' : '') + esc(who.last)) : 'Name') + ', personal communication, ' + (apaInlineDate(f) || 'Month Day, Year') + ').');
        break;
      case 'image':
        // 10.14: the museum and its city (session 3).
        lead(yearOnlyAPA(f.year), bracket(f.title, 'Image', true)); add(joinComma([esc(f.institution), esc(f.city)]) ? endDot(joinComma([esc(f.institution), esc(f.city)])) : '');
        if (f.url) add(esc(f.url));
        break;
      case 'govdoc':
        lead(yearOnlyAPA(f.year), idot(f.title)); add(f.publisher ? endDot(esc(f.publisher)) : '');
        if (f.url) add(esc(f.url));
        break;
      case 'podcast': {
        // 10.13, the spec's golden: Host, A. (Host). (date). Title (No. 5) [Audio podcast episode]. In <i>Show</i>. Network. URL
        var host = parseAuthor(f.author);
        if (host) {
          var hi = host.org ? '' : initialsOf(host.first);
          A = (host.org ? esc(host.name) : (hi ? esc(host.last) + ', ' + esc(hi) : esc(host.last))) + ' (Host).';
        }
        var ep = f.title ? esc(f.title) + (f.episode ? ' (No. ' + esc(f.episode) + ')' : '') + ' [Audio podcast episode].' : '';
        lead(apaDateParen(f), ep);
        if (f.container) add('In ' + italic(f.container) + '.');
        add(f.publisher ? endDot(esc(f.publisher)) : '');
        if (f.url) add(esc(f.url));
        break;
      }
      case 'speech':
        // 10.5 (conference sessions and presentations): Speaker. (date). <i>Title</i> [Speech]. Event, City. URL
        lead(apaDateParen(f), bracket(f.title, 'Speech', true));
        add(joinComma([esc(f.container), esc(f.city || f.institution)]) ? endDot(joinComma([esc(f.container), esc(f.city || f.institution)])) : '');
        if (f.url) add(esc(f.url));
        break;
      case 'poem':
        if (f.publisher || f.editors || f.pages || !f.url) {
          // In a book (10.3): Poet. (Year). Title. In A. Editor (Ed.), <i>Book</i> (p. 45). Publisher.
          lead(yearOnlyAPA(f.year), pdot(f.title));
          if (f.container) add('In ' + (f.editors ? nameAPAEditor(f.editors) + ' (Ed.), ' : '') + italic(f.container) + (f.pages ? ' (' + pagesLabel(f.pages) + ')' : '') + '.');
          add(f.publisher ? endDot(esc(f.publisher)) : '');
        } else {
          // On a website (10.16): Poet. (Year). <i>Title</i>. Site. URL
          lead(yearOnlyAPA(f.year), idot(f.title));
          add(f.container ? endDot(esc(f.container)) : '');
        }
        if (f.url) add(esc(f.url));
        break;
    }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* CMOS 17 bibliography entries. Session 3 (CHANGED lists every output that moved): a website's
     name is roman (14.206), as the notes already had it; a newspaper's name loses an initial
     "The" (14.191), as in the notes; an interviewer is named first name first; a missing date
     is "n.d." where the entry is built around one (14.144); a website or a Wikipedia article
     with no date of its own gives the access date (14.207) and never "Last modified ."; a city
     with no publisher is "City: n.p." (14.132), as in the notes; and a field left blank leaves
     no ", ." or "( )" behind. */
  function formatChicago(type, f) {
    var A = authorChicago(f.author), out = [];
    function add(x) { if (x && x.replace(/[.\s]/g,'')) out.push(x); }
    // "City: Publisher, Year." with what is missing left out; "n.d." only beside a publisher.
    function facts() {
      var city = String(f.city || '').trim();
      var who = f.publisher ? (city ? esc(city) + ': ' : '') + esc(f.publisher) : (city ? esc(city) + ': n.p.' : '');
      // CMOS 17 14.144: a missing date is "n.d." in the date's place; with no publisher or place before it the
      // element begins with it, so it is capitalized ("N.d."). A source with no title or author stays empty.
      var line = joinComma([who, r(f.year) || (who ? 'n.d.' : ((f.title || f.author) ? 'N.d.' : ''))]);
      return line ? endDot(line) : '';
    }
    function accessed() {
      return f.accessYear ? 'Accessed ' + noteDate(f.accessMonth, f.accessDay, f.accessYear) + '.' : '';
    }
    var url = f.url ? esc(f.url) + '.' : '';
    switch (type) {
      case 'book':
      case 'govdoc':
        add(A); add(idot(tc(f.title))); add(facts()); add(url);
        break;
      case 'bookChapter':
        add(A); add(qdot(tc(f.title)));
        if (f.container) add('In ' + italic(tc(f.container)) + (f.editors ? ', edited by ' + nameFirstLast(f.editors) : '') + (f.pages ? ', ' + esc(f.pages) : '') + '.');
        add(facts());
        break;
      case 'magazine':
      case 'newspaper': {
        add(A); add(qdot(tc(f.title)));
        var paper = type === 'newspaper' ? stripArticleThe(f.container) : f.container;
        var md = joinComma([italic(tc(paper)), chicagoDate(f) || 'n.d.']);
        add(endDot(md));
        add(url);
        break;
      }
      case 'journal': {
        add(A); add(qdot(tc(f.title)));
        var j = italic(tc(f.container)) + (f.volume ? ' ' + r(f.volume) : '');
        if (f.issue) j += (j ? ', ' : '') + 'no. ' + esc(f.issue);
        j += (j ? ' ' : '') + '(' + (r(f.year) || 'n.d.') + ')' + (f.pages ? ': ' + esc(f.pages) : '');
        add(j + '.');
        add(url);
        break;
      }
      case 'website':
        add(A); add(qdot(tc(f.title)));
        add(f.container ? pdot(tc(f.container)) : '');
        add(joinComma([r(f.publisher), chicagoDate(f)]) ? endDot(joinComma([r(f.publisher), chicagoDate(f)])) : '');
        if (!f.pubYear) add(accessed());
        add(url);
        break;
      case 'wikipedia':
        add(qdot(tc(f.title))); add('Wikipedia.');   // a site's name, roman (14.206), session 3
        if (f.updatedYear) add('Last modified ' + chicagoUpdatedDate(f) + '.');
        else add(accessed());
        add(url);
        break;
      case 'encyclopedia':
        add(A); add(qdot(tc(f.title)));
        add(endDot(joinComma([italic(tc(f.container)), f.edition ? esc(f.edition) + ' ed.' : '', r(f.year)])));
        add(url);
        break;
      case 'video':
        add(qdot(tc(f.title))); add(esc(f.container || 'YouTube') + ' video.');
        add(joinComma([f.author ? 'Posted by ' + esc(f.author) : '', chicagoDate(f)]) + '.');
        add(url);
        break;
      case 'interview':
        add(A); add('Interview' + (f.interviewer ? ' by ' + nameFirstLast(f.interviewer) : '') + '.');
        add(chicagoDate(f) ? chicagoDate(f) + '.' : '');
        break;
      case 'image':
        add(A); add(idot(tc(f.title))); add(r(f.year) ? r(f.year) + '.' : '');
        add(joinComma([esc(f.institution), esc(f.city)]) + '.');
        add(url);
        break;
      /* Session 2, CMOS 17 bibliography entries. */
      case 'poem':
        add(A); add(qdot(tc(f.title)));
        if (f.publisher || f.editors || f.pages || !f.url) {
          // 14.106-14.112 (a part of an edited book): In <i>Book</i>, edited by Ana Lopez, 45. City: Publisher, Year.
          if (f.container) add('In ' + italic(tc(f.container)) + (f.editors ? ', edited by ' + nameFirstLast(f.editors) : '') + (f.pages ? ', ' + esc(f.pages) : '') + '.');
          add(facts());
        } else {
          // 14.206 (a page on a website): "Title." Site, Year. URL.
          var sy = joinComma([esc(tc(f.container)), r(f.year)]);
          add(sy ? sy + '.' : '');
        }
        add(url);
        break;
    }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* A style and type whose form neither this page's author nor the second model could verify
     against the manual is not written out; the entry says to check the manual (E14 spec, step 3).
     Keyed "style type". */
  var CHECK_MANUAL = {
    // Session 2: CMOS 17's bibliography forms for a podcast episode and a speech could not be
    // verified by the second model (Sonnet, 2026-12-10), so they are not written out.
    'chicago podcast': true, 'chicago speech': true
  };
  function formatCitation(style, type, f) {
    if (CHECK_MANUAL[style + ' ' + type]) return checkManual(style);
    if (style === 'apa') return formatAPA(type, f);
    if (style === 'chicago') return formatChicago(type, f);
    return formatMLA(type, f);
  }
  function checkManual(style) {
    return (style === 'apa' ? 'APA' : style === 'chicago' ? 'Chicago' : 'MLA') + ': check the manual for this type of source.';
  }
  /* The list's heading; an annotated list is an "Annotated Bibliography" in every style
     (session 2, the spec's wording). */
  function headingFor(style, annotated) {
    if (annotated) return 'Annotated Bibliography';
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
  var APA_WHOLE = { book: true, image: true, govdoc: true, video: true, website: true, speech: true };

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
    // "p. 45", "pp.45", "page 45" -> the number; the word "Page" alone (the chart's placeholder) stays.
    return String(f.intextPage || '').trim().replace(/^(pp?\.\s*|pages?\s+)/i, '').trim();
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
    var t = shortTitle(tc(title), true);   // session 3: every type's title in title case, as the entry has it
    if (!t) return '';
    return MLA_WHOLE[type] ? '<i>' + esc(t) + '</i>' : '“' + esc(t) + '”';
  }
  function apaTitleCite(type, title, comma) {
    // Title case in the text (APA 7 section 8.14), whatever case the reference list uses.
    var t = titleCase(shortTitle(title, false), 'apa');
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
    if (type === 'magazine' || type === 'newspaper' || type === 'website' || type === 'video' || type === 'podcast' || type === 'speech') y = f.pubYear;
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
       Since session 2 the reference entries put the title first too, so the two agree. */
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
    var title = String(f.title || '').trim();
    if (!a && !title) return nothingYet(label);
    /* Session 2: a note missing what it is built around says what to type instead of printing
       a stray comma or an empty "( )" (the session 1 verifier's carry-over). */
    var need = [];
    if (!title) need.push(type === 'book' ? 'the title' : type === 'website' ? 'the page title' : 'the article title');
    if ((type === 'journal' || type === 'magazine' || type === 'newspaper') && !String(f.container || '').trim()) {
      need.push(type === 'journal' ? 'the journal’s name' : type === 'magazine' ? 'the magazine’s name' : 'the newspaper’s name');
    }
    if (need.length) return { label: label, html: 'Type ' + need.join(' and ') + ' to see the note.', narrative: null, empty: true };
    title = tc(title);   // session 3: headline style, as the bibliography entry has it
    if (a) parts.push(noteName(a));
    // A quoted title carries its comma inside the closing quotation mark, or none after ? or !.
    var qt = '“' + esc(title) + (endsTerminal(title) ? '' : ',') + '”';
    var body;
    if (type === 'book') {
      // City: Publisher, Year.
      var place = String(f.city || '').trim();
      // CMOS 17 14.132: a city with no publisher is "City: n.p.".
      var facts = joinComma([f.publisher ? (place ? esc(place) + ': ' : '') + esc(f.publisher) : (place ? esc(place) + ': n.p.' : ''), r(f.year) || 'n.d.']);
      body = '<i>' + esc(title) + '</i> (' + facts + ')';
      if (body) parts.push(body);
      if (page) parts.push(esc(page));
    } else if (type === 'journal') {
      parts.push(qt);
      var j = '<i>' + esc(tc(f.container)) + '</i>' +
        (f.volume ? ' ' + esc(f.volume) : '') +
        (f.issue ? ', no. ' + esc(f.issue) : '') +
        ' (' + (f.year ? esc(f.year) : 'n.d.') + ')' +
        (page ? ': ' + esc(page) : '');
      if (j.trim()) parts.push(j.trim());
      if (f.url) parts.push(esc(f.url));
    } else if (type === 'magazine' || type === 'newspaper') {
      parts.push(qt);
      // CMOS 14.191: a newspaper's name loses an initial "The" in a note.
      var paper = type === 'newspaper' ? stripArticleThe(f.container) : f.container;
      if (paper) parts.push('<i>' + esc(tc(paper)) + '</i>');
      var d = noteDate(f.pubMonth, f.pubDay, f.pubYear);
      if (d) parts.push(d);
      if (page) parts.push(esc(page));
      if (f.url) parts.push(esc(f.url));
    } else { // website: the site's name in roman (CMOS 14.206), then the date or the access date
      parts.push(qt);
      if (f.container) parts.push(esc(tc(f.container)));
      if (f.publisher) parts.push(esc(f.publisher));
      var wd = f.pubYear ? noteDate(f.pubMonth, f.pubDay, f.pubYear) : '';
      if (wd) parts.push(wd);
      else if (f.accessYear) parts.push('accessed ' + noteDate(f.accessMonth, f.accessDay, f.accessYear));
      if (f.url) parts.push(esc(f.url));
    }
    // A quoted title already ends in its comma (inside the closing quotation mark), or in ? or !.
    var text = '';
    for (var i = 0; i < parts.length; i++) {
      if (i > 0) text += /”$/.test(parts[i - 1]) ? ' ' : ', ';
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

  /* An annotation as paragraphs of plain text (a blank line starts a new one); the page puts
     each through esc() or textContent. */
  function annotationParas(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(function (p) { return p.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  }

  /* Entry HTML as text for the clipboard: tags dropped, the curly quotes straightened (as the
     page always copied), and the four entities esc() writes turned back into characters, which
     the page used to leave in the copied text as "&amp;". */
  function toPlain(html) {
    return stripHtml(html).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&mdash;/g, '—').replace(/&amp;/g, '&');
  }

  var api = {
    TYPES: TYPES, TYPE_ORDER: TYPE_ORDER, MONTHS: MONTHS, NEW_TYPES: NEW_TYPES, TITLE_HINT: TITLE_HINT,
    CHECK_MANUAL: CHECK_MANUAL, titleCase: titleCase, annotationParas: annotationParas,
    format: formatCitation, formatMLA: formatMLA, formatAPA: formatAPA, formatChicago: formatChicago,
    intext: intext, shortTitle: shortTitle, headingFor: headingFor, sortKeyFor: sortKeyFor,
    parseAuthor: parseAuthor, initialsOf: initialsOf, esc: esc, escAttr: escAttr,
    stripHtml: stripHtml, toPlain: toPlain, NOTE_TYPES: NOTE_TYPES
  };
  root.CgFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
