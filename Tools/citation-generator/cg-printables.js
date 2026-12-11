/* cg-printables.js: the two one-page printables of 082 Citation Generator, as CgPrintables
   (Improvement list E14, session 3). Pure data and pure functions: no DOM, no storage. A classic
   script; the page loads it after cg-format.js.

     CgPrintables.chart(style)     the "how to cite" chart for one style: { title, intro, tips,
                                   heading, intextLabel, rows }, one row per type in TYPE_ORDER,
                                   each { type, label, entry, intext, narrative } with entry and
                                   intext the HTML CgFormat writes (<i> and escaped text)
     CgPrintables.CHART_FIELDS     the placeholder source the chart formats for each type
     CgPrintables.CHECKLIST        the credibility checklist: { title, intro, sections, verdict }
     CgPrintables.nodes(doc, html) CgFormat's HTML as DOM nodes (text and <i> only), so the page
                                   draws a chart with no markup sink

   THE CHART CANNOT DRIFT FROM THE FORMATTER: every entry and in-text line on it is
   CgFormat.format() / CgFormat.intext() called on CHART_FIELDS, placeholders such as
   "Last, First", "Title", "Publisher" and "Year" in place of a real source. Change a format and
   the chart changes with it. Titles are typed in sentence case ("Book title"), which is what APA
   prints; MLA and Chicago put them in title case themselves, so each style's chart shows each
   style's capitals.

   THE CHECKLIST is original: five questions a reader asks of any source, two or three yes /
   unsure / no lines under each, each phrased so that "yes" is the good sign. It follows no named
   published test. Nothing here names a real source or a real person. */
(function (root) {
  'use strict';

  var C = root.CgFormat;

  var DATE = { Month: 'Month', Day: 'Day', Year: 'Year' };
  function date(prefix) {
    var o = {};
    o[prefix + 'Month'] = DATE.Month; o[prefix + 'Day'] = DATE.Day; o[prefix + 'Year'] = DATE.Year;
    return o;
  }
  function join() {
    var o = {};
    for (var i = 0; i < arguments.length; i++) for (var k in arguments[i]) o[k] = arguments[i][k];
    return o;
  }

  /* One placeholder source per type: the fields a typical source of that kind has, not every
     optional one. */
  var PERSON = 'Last, First';
  var CHART_FIELDS = {
    book: { author: PERSON, title: 'Book title', publisher: 'Publisher', city: 'City', year: 'Year', intextPage: 'Page' },
    bookChapter: { author: PERSON, title: 'Chapter title', container: 'Book title', editors: PERSON, publisher: 'Publisher', city: 'City', year: 'Year', pages: 'First–Last', intextPage: 'Page' },
    magazine: join({ author: PERSON, title: 'Article title', container: 'Magazine Name', pages: 'First–Last', intextPage: 'Page' }, date('pub')),
    newspaper: join({ author: PERSON, title: 'Article title', container: 'Newspaper Name', pages: 'Page', intextPage: 'Page' }, date('pub')),
    journal: { author: PERSON, title: 'Article title', container: 'Journal Name', volume: 'Volume', issue: 'Issue', year: 'Year', pages: 'First–Last', url: 'https://doi.org/DOI', intextPage: 'Page' },
    website: join({ author: PERSON, title: 'Page title', container: 'Website Name', url: 'URL' }, date('pub'), date('access')),
    wikipedia: join({ title: 'Article title', url: 'URL' }, date('updated'), date('access')),
    encyclopedia: { author: PERSON, title: 'Entry title', container: 'Encyclopedia Name', year: 'Year', intextPage: 'Page' },
    video: join({ author: 'Channel Name', title: 'Video title', container: 'YouTube', url: 'URL' }, date('pub')),
    interview: join({ author: PERSON }, date('pub')),
    image: { author: PERSON, title: 'Title of the work', institution: 'Museum Name', city: 'City', year: 'Year' },
    govdoc: { author: 'Agency Name', title: 'Report title', publisher: 'Publisher', city: 'City', year: 'Year', url: 'URL', intextPage: 'Page' },
    podcast: join({ author: PERSON, title: 'Episode title', container: 'Podcast Name', episode: 'Number', publisher: 'Network', url: 'URL' }, date('pub')),
    speech: join({ author: PERSON, title: 'Speech title', container: 'Event Name', city: 'City' }, date('pub')),
    poem: { author: PERSON, title: 'Poem title', container: 'Book title', editors: PERSON, publisher: 'Publisher', city: 'City', year: 'Year', pages: 'Page', intextPage: 'Page' }
  };

  var STYLE_INFO = {
    mla: {
      title: 'How to cite in MLA style (9th edition)',
      intextLabel: 'In the text',
      tips: [
        'Title the list Works Cited and put the sources in alphabetical order by the first word of each entry.',
        'Double-space the whole list and indent every line after the first by half an inch.',
        'Leave out any part your source does not have.'
      ]
    },
    apa: {
      title: 'How to cite in APA style (7th edition)',
      intextLabel: 'In the text',
      tips: [
        'Title the list References and put the sources in alphabetical order by the first word of each entry.',
        'Double-space the whole list and indent every line after the first by half an inch.',
        'Capitalize only the first word of a title, the first word after a colon or a dash, and names.'
      ]
    },
    chicago: {
      title: 'How to cite in Chicago style (17th edition, notes and bibliography)',
      intextLabel: 'First footnote',
      tips: [
        'Title the list Bibliography and put the sources in alphabetical order by the first word of each entry.',
        'Indent every line of an entry after the first by half an inch.',
        'The first time you cite a source, write a full footnote; after that, a short note with the last name, a short title and the page is enough.'
      ]
    }
  };
  var INTRO = 'Swap each placeholder for your source’s details, and keep the punctuation and the italics exactly as shown.';

  function chart(style) {
    var s = STYLE_INFO[style] ? style : 'mla';
    var info = STYLE_INFO[s];
    var rows = C.TYPE_ORDER.map(function (type) {
      var f = CHART_FIELDS[type];
      var it = C.intext(s, type, f);
      return {
        type: type, label: C.TYPES[type].label,
        entry: C.format(s, type, f),
        intext: it.seeBib ? 'See the bibliography entry.' : it.html,
        narrative: it.narrative || ''
      };
    });
    return { style: s, title: info.title, intro: INTRO, tips: info.tips.slice(), heading: C.headingFor(s),
      intextLabel: info.intextLabel, rows: rows };
  }

  var CHECKLIST = {
    title: 'Can I trust this source?',
    intro: 'Answer each question about your source. A yes is a good sign.',
    sections: [
      { heading: 'Who made it?', items: [
        'Can I find the name of the person or the group that made it?',
        'Does the person or group know this subject well (from training, a job or experience)?',
        'Can I find out more about them, or a way to contact them?'
      ] },
      { heading: 'When was it made?', items: [
        'Can I find when it was published or last updated?',
        'Is it recent enough for my topic?',
        'Do its links still work (leave this one blank if it is not online)?'
      ] },
      { heading: 'Why was it made?', items: [
        'Is it mainly trying to inform, rather than to sell something or win me over?',
        'Does it show more than one side, or say openly which side it takes?',
        'Are any ads or sponsors kept clearly apart from the information?'
      ] },
      { heading: 'How do they know?', items: [
        'Does it say where its facts come from (research, data, interviews or other sources)?',
        'Can I find the same facts in another source I trust?',
        'Is it written carefully, without exaggeration, insults or many mistakes?'
      ] },
      { heading: 'Who is it for?', items: [
        'Can I tell who it was made for (students, experts or the general public)?',
        'Can I understand it well enough to use it?'
      ] }
    ],
    answers: ['Yes', 'Unsure', 'No'],
    verdict: {
      heading: 'My verdict',
      choices: ['Use it', 'Use it, but check its facts in another source', 'Find a better source'],
      because: 'Because:'
    },
    note: 'More yes answers are a good sign, but one serious no, such as facts you cannot check anywhere, can be reason enough to find another source.'
  };

  /* CgFormat's HTML (escaped text, <i>…</i>, and &mdash;) as DOM nodes. Anything else that looks
     like a tag is kept as text, so nothing here is ever parsed as markup. */
  var ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&mdash;': '—' };
  function decode(s) { return s.replace(/&(amp|lt|gt|nbsp|mdash);/g, function (m) { return ENT[m]; }); }
  function nodes(doc, html) {
    var frag = doc.createDocumentFragment();
    var parts = String(html || '').split(/(<i>|<\/i>)/);
    var target = frag;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === '<i>' && target === frag) { target = doc.createElement('i'); frag.appendChild(target); }
      else if (p === '</i>' && target !== frag) target = frag;
      else if (p) target.appendChild(doc.createTextNode(decode(p)));
    }
    return frag;
  }

  var api = { chart: chart, CHART_FIELDS: CHART_FIELDS, STYLE_INFO: STYLE_INFO, CHECKLIST: CHECKLIST, nodes: nodes, decode: decode };
  root.CgPrintables = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
