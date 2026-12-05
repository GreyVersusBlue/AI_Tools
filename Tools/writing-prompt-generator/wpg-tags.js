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
    'Choose the sentence from the text you would most like to read aloud to the class. Copy it down, and explain in two or three sentences why you chose it.': t([6], [QW]),
    'Describe the picture the text put most clearly in your mind. Name one detail from the text that helped you see it.': t([6], [QW]),
    'Write down one question you had while reading the text. Explain which detail from the text made you wonder about it.': t([6], [J]),
    'Choose one person, character or idea from the text that you would like to learn more about. Explain why, using one detail from the text.': t([6], [J]),
    'Summarize the text in three sentences for someone who has not read it. Then name the one detail from the text you think they should not miss.': t([6], [A]),
    'Explain how the text made you feel at the start and how that feeling changed by the end. Use one detail from each part to show the change.': t([7], [J]),
    'Explain why the author might have included one scene, example or paragraph that seems small at first. Support your answer with two details from the text.': t([7], [A]),
    'Choose a moment where you disagreed with a person or character in the text. Explain why you disagreed, using one detail from the text as evidence.': t([7], [QW]),
    'Explain how one fact or event in the text connects to something you have learned in another class. Give one detail from the text, and explain the connection in two or three sentences.': t([7], [J]),
    'Explain why the author might have started the text the way they did. Analyze the first few sentences, and give two reasons, each tied to a detail from the text.': t([8], [A]),
    'Compare your first impression of a person or character in the text with your final impression. Use two details from the text to explain what changed your mind.': t([8], [J]),
    'Choose one place where the author gives the reader information slowly or holds it back. Explain the effect of that choice, using two details from the text.': t([8], [A]),
    'Analyze one sentence from the text that you think is written especially well. Explain two choices the author made in that sentence and what each one does for the reader.': t([8], [J]),
    'Compare how two people or characters in the text react to the same event or idea. Explain what the difference shows, using one detail for each.': t([8], [A]),
    // ms analysis
    'Explain how one person, character or idea changes from the beginning of the text to the end. Name what causes the change and give two details from the text as proof.': t([7], [A]),
    'Find one detail in the text that tells you something important about a person or character. Explain what that one detail shows.': t([6], [QW]),
    'Compare how the text begins with how it ends. Explain why the author might have chosen that ending, using one detail from each part as evidence.': t([8], [A]),
    'Explain what you think the main idea or theme of the text is. Support it with two details from the text and explain how they connect to each other.': t([7], [J]),
    'Identify the main problem or question the text is about. Give one detail from the text that shows why it is important.': t([6], [QW]),
    'Find one word in the text that creates a strong feeling or picture. Explain what the word shows and why the author might have chosen it over a plainer word.': t([6], [QW]),
    'Name one thing the author wants the reader to understand by the end of the text. Support your answer with one detail from the text.': t([6], [A]),
    'Choose a person, character or speaker in the text and describe them with three adjectives. Prove one of the adjectives with a detail from the text.': t([6], [J]),
    'Identify the most important event or point in the middle of the text. Explain how it connects to the ending, using one detail from the text.': t([6], [A]),
    'Explain how the author uses one comparison or contrast in the text to help the reader understand an idea. Use two details from the text as evidence.': t([7], [A]),
    'Explain how a conflict or problem in the text builds from the beginning to the turning point. Give two details from the text that show it growing.': t([7], [A]),
    'Explain why a person or character in the text acts the way they do in one key moment. Use two details from the text to show what is driving them.': t([7], [J]),
    'Explain how the setting or the situation in the text affects what happens. Use two details from the text as evidence.': t([7], [A]),
    'Analyze how the author uses one piece of figurative language, in the text, such as a simile, metaphor or personification. Quote it exactly, and explain what it compares and what it adds to the meaning.': t([8], [A]),
    'Compare two parts of the text that seem to pull against each other. Explain what the author might be showing through that contrast, with one detail from each part.': t([8], [A]),
    'Analyze how the author\'s word choice creates the mood of one passage. Point to three words or phrases from the text, and explain the effect of each.': t([8], [A]),
    'Analyze how the author reveals one person or character to the reader through what they say, do or think. Give two examples from the text, and explain what each one reveals.': t([8], [J]),
    'Analyze how the order the author chose for the events or ideas in the text affects the reader. Use two details from the text to support your analysis.': t([8], [A]),
    // ms poetry
    'Write a poem of at least eight lines about a place you know well. Use at least two of the five senses and one comparison with like or as.': t([6], [C]),
    'Write a poem of at least ten lines about a change of season. Use one metaphor, and use one line at least twice.': t([7], [C]),
    'Write a found poem of eight to twelve lines using only words and phrases taken from the text. Arrange them so the poem shows the most important idea of the text.': t([8], [C]),
    'Write a sequence of three haiku about one ordinary moment in a school day. Follow the five-seven-five syllable pattern in each one.': t([7], [C, QW]),
    'Write an acrostic poem using the letters of a word that names something you enjoy. Each line should describe that thing, and at least one line should use a sound word.': t([6], [C, QW]),
    'Write a poem of at least eight lines about a favorite food. Describe it with at least three of the five senses, and end with a line that sums up how it makes you feel.': t([6], [C]),
    'Write a list poem of at least ten lines about the sounds of a rainy day. Start each line with the words "I hear", and describe each sound in a few words.': t([6], [C, QW]),
    'Write a cinquain about an animal: five lines of two, four, six, eight and two syllables. Use strong verbs in the middle lines.': t([6], [C]),
    'Write a poem of at least eight lines about today\'s weather. Use personification at least twice, giving the weather human actions.': t([6], [C, QW]),
    'Write a poem of at least twelve lines in rhyming couplets about learning a new skill. Make sure each pair of lines rhymes, and include one simile.': t([7], [C]),
    'Write a poem of at least ten lines in which an ordinary object speaks to the reader. Give the object a clear personality through the words it chooses.': t([7], [C]),
    'Write a poem of at least ten lines that compares a day of the week to an animal. Keep the comparison going through the whole poem as an extended metaphor.': t([7], [C]),
    'Write a poem of three stanzas about one place in the morning, the afternoon and the night. Use one sensory detail in each stanza that changes as the day goes on.': t([7], [C]),
    'Write a free-verse poem of at least twelve lines about a moment of waiting. Use line breaks on purpose to slow the reader down, and repeat one image.': t([8], [C]),
    'Choose a poem your class has read, and write a poem of your own that follows its form, line length or rhyme pattern on a new subject. Write at least ten lines.': t([8], [C]),
    'Write a poem for two voices of at least twelve lines in which two very different things, such as a river and a road, describe the same day. Alternate the voices line by line.': t([8], [C]),
    'Write a poem of exactly fourteen lines about an everyday sound. Use alliteration in at least three lines, and end with a line that changes how the reader hears the sound.': t([8], [C]),
    'Write an ode of at least twelve lines praising something most people overlook, such as a pencil or a crack in the sidewalk. Speak to it directly, and use at least two metaphors.': t([8], [C]),
    // ms cer
    'Write a claim about what a person or main character values most. Support your claim with two pieces of evidence from the text, and explain how each piece of evidence proves your claim.': t([8], [A]),
    'Make a claim about whether the title is a good fit for the text. Give one piece of evidence from the text, and explain how it supports your claim.': t([6], [QW]),
    'Write a claim about the most important idea in the text. Support it with two pieces of evidence from the text, and explain how each one supports your claim.': t([7], [A]),
    'Write a claim about how the author wants readers to see the topic or a character in the text. Support it with two examples of word choice, and explain how each example shows this.': t([8], [A]),
    'Write a claim about which person or character in the text is the most helpful. Give one piece of evidence from the text, and explain in one or two sentences how it supports your claim.': t([6], [QW]),
    'Make a claim about the mood of the text: is it mostly cheerful, sad, tense or calm? Give one piece of evidence from the text, and explain how it shows that mood.': t([6], [QW]),
    'Write a claim about one lesson a reader can learn from the text. Support it with one piece of evidence, and explain how that evidence teaches the lesson.': t([6], [A]),
    'Make a claim about whether the ending of the text is satisfying. Give one piece of evidence from the text, and explain why it supports your claim.': t([6], [J]),
    'Write a claim about which single word is the most important in the text. Give one sentence where the word appears as your evidence, and explain why that word matters.': t([6], [QW]),
    'Make a claim about why a person or character in the text makes an important decision. Support it with two pieces of evidence from the text, and explain how each one shows the reason.': t([7], [A]),
    'Make a claim about what causes the biggest change in the text. Support it with two pieces of evidence, and explain how each one shows cause and effect.': t([7], [A]),
    'Write a claim about whether a person or character in the text is a good leader, friend or teammate. Give two pieces of evidence from the text, and explain your reasoning for each.': t([7], [A]),
    'Make a claim about which part of the text is the turning point, the place where the story, argument or idea shifts. Support it with two pieces of evidence, and explain how each one shows that things change from there.': t([7], [A]),
    'Write a claim about one problem in the text and whether it is solved. Give two pieces of evidence from the text, and explain in your reasoning why it is or is not solved.': t([7], [J]),
    'Write a claim about why the author chose the point of view used in the text, such as first person, third person or a speaker\'s voice. Support it with two pieces of evidence, and explain how each one shows what that point of view adds.': t([8], [A]),
    'Make a claim comparing two people, characters or ideas in the text. Support it with two pieces of evidence for each one, and explain how the evidence proves your comparison.': t([8], [A]),
    'Write a claim about how the author builds suspense, tension or interest in the text. Support it with three pieces of evidence, and explain how each one keeps the reader reading.': t([8], [A]),
    'Make a claim about whether the title or the first sentence does more to prepare the reader for the text. Give one piece of evidence about each, and explain your reasoning.': t([8], [QW]),
    // hs response
    'Choose the passage in the text that changed how you understood it. Explain what shifted for you, and quote one or two lines that caused the shift.': t(null, [J]),
    'Identify a question the text leaves unanswered. Explain why the author might have left it open, using two details from the text as evidence.': t(null, [A]),
    'Pick the one sentence in the text you would argue is the most important. In one paragraph, explain your choice and how it connects to the rest of the text.': t(null, [QW]),
    'Connect the text to another text you have read this year. Explain one way they are alike and one way they differ, with a detail from each.': t(null, [J]),
    'Identify the moment in the text where your sympathy for a person or character shifted. Explain why, quoting the line where the shift happened.': t(null, [J]),
    'Write a short letter to the author of the text that asks one question and makes one comment. Ground each in a specific detail or quotation from the text.': t(null, [QW]),
    'Argue whether the text would work better if it were shorter or longer. Support your position with two specific passages from the text.': t(null, [A]),
    'Choose an image, phrase or idea from the text that stayed with you after reading. In one paragraph, explain why it lingered, citing the passage where it appears.': t(null, [QW]),
    'Explain what the text assumes its readers already know. Use two details from the text to show the assumption, and explain how a reader without that knowledge might read it differently.': t(null, [A]),
    'Rewrite one short passage of the text from a different point of view in a single paragraph. Then explain in two or three sentences what the new view reveals that the original kept hidden.': t(null, [J]),
    // hs analysis
    'Analyze how the point of view of the text shapes what readers learn and do not learn. Support your analysis with three pieces of evidence from the text.': t(null, [A]),
    'Explain how the structure of the text, such as its order, its sections or its line breaks, builds its meaning. Use two specific examples from the text.': t(null, [A]),
    'Trace one image, symbol or repeated word through the text. Explain how its meaning develops, citing at least three places where it appears.': t(null, [A]),
    'Analyze the tone of the text and how it changes. Point to two word choices that create the tone, and explain the effect of each one.': t(null, [A]),
    'Analyze how the opening of the text sets up expectations that the rest of it either fulfills or overturns. Support your analysis with two passages from the opening and one from later in the text.': t(null, [A]),
    'Analyze how the author uses dialogue, quotation or voice to reveal a person or character in the text. Cite two passages, and explain what each reveals beyond what is literally said.': t(null, [A]),
    'Analyze how the author uses sentence length and rhythm in one key passage of the text. Quote two sentences, and explain how their structure supports what the passage says.': t(null, [A]),
    'Analyze how the author develops a central idea or theme across the text. Trace it through three moments, and explain how each one adds to it.': t(null, [A]),
    'Analyze how the author uses one contrast, such as past and present or two opposing ideas, to shape the meaning of the text. Cite three passages, and explain what each one adds to the contrast.': t(null, [J]),
    'Analyze how the author supports the central claim or theme of the text with different kinds of evidence, such as facts, examples, images or quotations. Cite three passages, and explain what each kind of support does for the reader.': t(null, [A]),
    // hs poetry
    'Write a sonnet of fourteen lines about something that is slowly disappearing. Choose a rhyme scheme, and use the last two lines to turn the poem in a new direction.': t(null, [C]),
    'Write a poem of at least twelve lines in which every stanza begins with the same phrase. Use the repetition to build toward a change in the final stanza.': t(null, [C]),
    'Write a free-verse poem that answers one line from the text. Place that line at the top as an epigraph, and use at least two images of your own.': t(null, [C]),
    'Write a poem of at least ten lines from the point of view of an object in your classroom. Use enjambment at least three times, and end on a strong image.': t(null, [C]),
    'Write a villanelle about a habit that is hard to break. Follow the form\'s nineteen lines, its two repeating refrains and its two rhyme sounds.': t(null, [C]),
    'Write a prose poem of one paragraph about a single minute in a crowded place. Use no line breaks, and let rhythm and repetition carry the poem instead.': t(null, [C]),
    'Write a golden shovel poem: take one short line of six to ten words from the text your class has read, and use each of its words, in order, as the last word of each line of your poem.': t(null, [C]),
    'Write a poem of four quatrains with an ABAB rhyme scheme about a skill that took you a long time to learn. Let the final quatrain shift in tone.': t(null, [C]),
    'Write an elegy of at least twelve lines for something that is not a person, such as a closed shop, a lost notebook or a broken phone. Move from loss toward acceptance by the end.': t(null, [C]),
    'Write a poem of exactly ten lines in which every line is a question. Arrange the questions so that the last one answers or reframes the others.': t(null, [C, QW]),
    // hs cer
    'Write a claim about the central conflict or problem in the text. Support it with three pieces of evidence, and explain how each piece connects to your claim.': t(null, [A]),
    'Make a claim about whether the author or narrator of the text can be trusted. Give two pieces of evidence from the text, and explain your reasoning for each.': t(null, [A]),
    'Write a claim about what the author wants readers to do or believe after reading the text. Support it with two quotations, and explain how each one points to that purpose.': t(null, [A]),
    'Make a claim about which detail in the text a careful reader should not skip. Give one piece of evidence, and write two sentences of reasoning on why it matters.': t(null, [QW]),
    'Make a claim about the author\'s purpose in the text. Support it with three pieces of evidence, explain how each one serves that purpose, and answer one possible counterclaim.': t(null, [A]),
    'Write a claim about which choice made in the text, by a person, character, group or the author, has the greatest consequences. Support it with two pieces of evidence, and explain the chain of cause and effect in your reasoning.': t(null, [A]),
    'Make a claim about how the setting or context of the text shapes its meaning. Support it with two quotations, and explain how each one ties the setting to the meaning.': t(null, [A]),
    'Write a claim about whether the ending of the text resolves its central tension or leaves it open. Give two pieces of evidence, and explain your reasoning, including why the author might have chosen that ending.': t(null, [J]),
    'Make a claim about the most powerful technique the author uses in the text to affect the reader. Support it with two examples of that technique, and explain how each one works on the reader.': t(null, [A]),
    'In one paragraph, make a claim about how the title of the text adds to its meaning. Give one piece of evidence from the text, and write two sentences of reasoning that connect it to the title.': t(null, [QW])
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
