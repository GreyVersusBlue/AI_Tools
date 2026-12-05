/* Writing Prompt Generator — which grade (6, 7, 8) and which purpose a prompt
   is for, so the Grade and Purpose menus can narrow a draw (E05).

   TAGS is keyed by a prompt's exact text in wpg-prompts.js. A prompt with no
   entry takes its genre's defaults below. So editing a prompt's text means
   editing its key here too: npm run test:writing-prompt-tags fails on a key
   that names no prompt, so a tag can never be lost silently.

   Grades belong to middle school only: a high school prompt has no grade, and
   an untagged middle school prompt is for all three (6, 7, 8). A teacher's own
   prompt may carry one purpose of its own ({ purpose: 'journal' }); without
   one it takes its genre's defaults like any untagged prompt.

   Pure data and pure functions, no storage, no DOM. */
(function (global) {
  'use strict';

  var GRADES = [6, 7, 8];

  var PURPOSES = [
    { key: 'quick-write', label: 'Quick write' },
    { key: 'journal', label: 'Journal' },
    { key: 'assessment', label: 'On-demand assessment' },
    { key: 'creative', label: 'Creative' }
  ];

  var DEFAULT_PURPOSES = {
    narrative: ['quick-write', 'journal'],
    descriptive: ['quick-write', 'journal'],
    persuasive: ['assessment'],
    expository: ['assessment'],
    creative: ['creative', 'quick-write'],
    response: ['quick-write', 'journal'],
    analysis: ['assessment'],
    poetry: ['creative'],
    cer: ['assessment']
  };

  var QW = 'quick-write', J = 'journal', A = 'assessment', C = 'creative';
  function t(grades, purposes) {
    var o = { purposes: purposes };
    if (grades) o.grades = grades;
    return o;
  }

  var TAGS = {
    // ms response
    'Choose one moment from the text that surprised you. Explain what the author did to surprise you, and point to one detail from the text that shows it.': t([6], [QW]),
    'Pick one choice a person or character makes in the text. Explain why they made that choice, using one detail from the text as evidence.': t([7], [J]),
    'Choose one word or phrase the author repeats in the text. Explain why the author might repeat it and what it adds, using two examples from the text.': t([8], [A]),
    'Which part of the text would you most want to talk over with a classmate? Explain why, and point to one sentence from the text that shows what you mean.': t([7], [QW]),
    // ms analysis
    'Explain how one character changes from the beginning of the text to the end. Name what causes the change and give two details from the text as proof.': t([7], [A]),
    'Find one detail in the text that tells you something important about a person or character. Explain what that one detail shows.': t([6], [QW]),
    'Compare how the text begins with how it ends. Explain why the author might have chosen that ending, using one detail from each part as evidence.': t([8], [A]),
    'Explain what you think the main idea or theme of the text is. Support it with two details from the text and explain how they connect to each other.': t([7], [J]),
    // ms poetry
    'Write a poem of at least eight lines about a place you know well. Use at least two of the five senses and one comparison with like or as.': t([6], [C]),
    'Write a poem of at least ten lines about a change of season. Use one metaphor, and use one line at least twice.': t([7], [C]),
    'Write a found poem of eight to twelve lines using only words and phrases taken from the text. Arrange them so the poem shows the most important idea of the text.': t([8], [C]),
    'Write a sequence of three haiku about one ordinary moment in a school day. Follow the five-seven-five syllable pattern in each one.': t([7], [C, QW]),
    // ms cer
    'Write a claim about what a main character values most. Support your claim with two pieces of evidence from the text, and explain how each piece of evidence proves your claim.': t([8], [A]),
    'Make a claim about whether the title is a good fit for the text. Give one piece of evidence from the text, and explain how it supports your claim.': t([6], [QW]),
    'Write a claim about the most important idea in the text. Support it with two pieces of evidence from the text, and explain how each one supports your claim.': t([7], [A]),
    'Write a claim about how the author wants readers to see the topic or a character. Support it with two examples of word choice, and explain how each example shows this.': t([8], [A]),
    // hs response
    'Choose the passage in the text that changed how you understood it. Explain what shifted for you, and quote one or two lines that caused the shift.': t(null, [J]),
    'Identify a question the text leaves unanswered. Explain why the author might have left it open, using two details from the text as evidence.': t(null, [A]),
    'Pick the one sentence in the text you would argue is the most important. In one paragraph, explain your choice and how it connects to the rest of the text.': t(null, [QW]),
    'Connect the text to another text you have read this year. Explain one way they are alike and one way they differ, with a detail from each.': t(null, [J]),
    // hs analysis
    'Analyze how the point of view of the text shapes what readers learn and do not learn. Support your analysis with three pieces of evidence from the text.': t(null, [A]),
    'Explain how the structure of the text, such as its order, its sections or its line breaks, builds its meaning. Use two specific examples from the text.': t(null, [A]),
    'Trace one image, symbol or repeated word through the text. Explain how its meaning develops, citing at least three places where it appears.': t(null, [A]),
    'Analyze the tone of the text and how it changes. Point to two word choices that create the tone, and explain the effect of each one.': t(null, [A]),
    // hs poetry
    'Write a sonnet of fourteen lines about something that is slowly disappearing. Choose a rhyme scheme, and use the last two lines to turn the poem in a new direction.': t(null, [C]),
    'Write a poem of at least twelve lines in which every stanza begins with the same phrase. Use the repetition to build toward a change in the final stanza.': t(null, [C]),
    'Write a free-verse poem that answers one line from the text. Place that line at the top as an epigraph, and use at least two images of your own.': t(null, [C]),
    'Write a poem of at least ten lines from the point of view of an object in your classroom. Use enjambment at least three times, and end on a strong image.': t(null, [C]),
    // hs cer
    'Write a claim about the central conflict or problem in the text. Support it with three pieces of evidence, and explain how each piece connects to your claim.': t(null, [A]),
    'Make a claim about whether the author or narrator of the text can be trusted. Give two pieces of evidence from the text, and explain your reasoning for each.': t(null, [A]),
    'Write a claim about what the author wants readers to do or believe after reading. Support it with two quotations, and explain how each one points to that purpose.': t(null, [A]),
    'Make a claim about which detail in the text a careful reader should not skip. Give one piece of evidence, and write two sentences of reasoning on why it matters.': t(null, [QW])
  };

  function isPurpose(key) {
    return PURPOSES.some(function (p) { return p.key === key; });
  }

  function isGrade(n) { return GRADES.indexOf(n) !== -1; }

  function tagOf(item) {
    return item && Object.prototype.hasOwnProperty.call(TAGS, item.text) ? TAGS[item.text] : null;
  }

  /** The grades an item ({ band, genre, text }) is for: [] for high school. */
  function gradesOf(item) {
    if (!item || item.band === 'hs') return [];
    var tag = tagOf(item);
    return (tag && tag.grades ? tag.grades : GRADES).slice();
  }

  /** The purposes an item is for: a teacher's own purpose first, then its tag,
      then its genre's defaults. */
  function purposesOf(item) {
    if (!item) return [];
    if (isPurpose(item.purpose)) return [item.purpose];
    var tag = tagOf(item);
    if (tag && tag.purposes) return tag.purposes.slice();
    return (DEFAULT_PURPOSES[item.genre] || []).slice();
  }

  /** Does the item pass a { grade, purpose } filter? A missing, null or 'any'
      field lets everything through. */
  function matches(item, filter) {
    var f = filter || {};
    if (f.grade != null && f.grade !== 'any' && gradesOf(item).indexOf(Number(f.grade)) === -1) return false;
    if (f.purpose != null && f.purpose !== 'any' && purposesOf(item).indexOf(f.purpose) === -1) return false;
    return true;
  }

  function purposeLabel(key) {
    var p = PURPOSES.filter(function (x) { return x.key === key; })[0];
    return p ? p.label : '';
  }

  global.WpgTags = {
    GRADES: GRADES, PURPOSES: PURPOSES, DEFAULT_PURPOSES: DEFAULT_PURPOSES, TAGS: TAGS,
    isPurpose: isPurpose, isGrade: isGrade, gradesOf: gradesOf, purposesOf: purposesOf,
    matches: matches, purposeLabel: purposeLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);
