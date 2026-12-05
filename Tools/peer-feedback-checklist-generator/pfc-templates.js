/* pfc-templates.js — the checklists 070 (Peer Feedback / Editing Checklist
   Generator) can start from (improvement list E10, AI-157).

   A plain global script, read by the page and by
   test/pfc-templates.test.mjs in a `vm` (no DOM, no storage).

     PfcTemplates.ORDER            the keys in the order the menu lists them
     PfcTemplates.<key>            { label, name, categories: [{ name, items: [text] }] }

   `label` is the menu's wording; `name` and `categories` are the template.
   The first four (narrative, argumentative, informative, blank) were inline in
   the page until E10 and are byte for byte what it held; the suite freezes
   them. The six that came with E10 keep to at most four categories, three
   lines in each and nine lines in all. The spec's bound was a weight
   (categories plus lines) of 17, the end of the page's `compact` size, but a
   half sheet is 478 px and four categories of three lines measured 534 px in
   Chromium: two lines past nine took a page each. Nine is what the original
   three-by-three templates hold, and fits. Every line is a statement a
   reviewer can tick or leave. The COPS template is the spec's example except
   its Spelling lines: "Words I was unsure of have been checked" is the
   author's own check, which a peer cannot mark, so the second-model content
   check replaced both (HISTORY.md, AI-157). */
(function (root) {
  'use strict';

  var PfcTemplates = {
    ORDER: ['narrative', 'argumentative', 'informative', 'analysis', 'research', 'poem', 'summary', 'cer', 'cops', 'blank'],

    narrative: {
      label: 'Narrative Writing',
      name: 'Personal Narrative',
      categories: [
        { name: 'Story Elements', items: ['Has a clear beginning, middle, and end', 'Characters and setting are introduced clearly', 'There is a clear problem or turning point'] },
        { name: 'Language & Style', items: ['Uses descriptive or sensory details', 'Sentences vary in length and structure', 'Dialogue (if used) is punctuated correctly'] },
        { name: 'Grammar & Mechanics', items: ['Complete sentences, no run-ons or fragments', 'Correct capitalization and punctuation', 'Spelling has been checked'] }
      ]
    },
    argumentative: {
      label: 'Argumentative / Persuasive',
      name: 'Argumentative / Persuasive Essay',
      categories: [
        { name: 'Argument & Evidence', items: ['States a clear claim or thesis', 'Gives at least two pieces of evidence or support', 'Addresses a counterargument'] },
        { name: 'Structure & Organization', items: ['Introduction has a clear hook and states the claim', 'Body paragraphs are organized logically', 'Conclusion restates the claim and wraps up'] },
        { name: 'Grammar & Mechanics', items: ['Complete sentences, no run-ons or fragments', 'Correct capitalization and punctuation', 'Spelling has been checked'] }
      ]
    },
    informative: {
      label: 'Informative / Expository',
      name: 'Informative / Expository Writing',
      categories: [
        { name: 'Content & Accuracy', items: ['Topic or focus is clearly stated', 'Facts and details support the topic', 'Includes at least one interesting example'] },
        { name: 'Structure & Organization', items: ['Ideas are in a logical order', 'Transitions connect ideas smoothly', 'Strong introduction and conclusion'] },
        { name: 'Grammar & Mechanics', items: ['Complete sentences, no run-ons or fragments', 'Correct capitalization and punctuation', 'Spelling has been checked'] }
      ]
    },
    blank: {
      label: 'Blank / General',
      name: 'General Peer Feedback',
      categories: [
        { name: 'Content', items: ['The main idea is clear', 'Ideas are supported with details or examples'] },
        { name: 'Organization', items: ['Writing is organized in a logical order', 'Has a clear beginning and ending'] },
        { name: 'Grammar & Mechanics', items: ['Complete sentences', 'Punctuation and capitalization are correct'] }
      ]
    },

    /* ---- added in E10 ---- */
    analysis: {
      label: 'Literary Analysis',
      name: 'Literary Analysis Essay',
      categories: [
        { name: 'Claim & Focus', items: ['The claim names the text and the idea being analyzed', 'The claim is an interpretation, not a retelling of the plot'] },
        { name: 'Evidence from the Text', items: ['Each body paragraph uses at least one quotation or detail from the text', 'Each quotation is introduced, not dropped in on its own'] },
        { name: 'Explanation', items: ['Each piece of evidence is followed by an explanation of what it shows', 'The writer explains how the author’s choices create meaning', 'The writer explains why the interpretation matters'] },
        { name: 'Conventions', items: ['The title and the author’s name are spelled correctly', 'The analysis stays in the present tense'] }
      ]
    },
    research: {
      label: 'Research Report',
      name: 'Research Report',
      categories: [
        { name: 'Focus', items: ['The topic or research question is stated in the introduction', 'Every section stays on the topic'] },
        { name: 'Sources & Evidence', items: ['Information comes from at least three different sources', 'Facts are put in the writer’s own words or quoted exactly', 'Each source is cited where its information is used'] },
        { name: 'Organization', items: ['Headings or topic sentences show what each section is about', 'The conclusion sums up what was learned'] },
        { name: 'Source List', items: ['A list of sources is included at the end', 'The source list follows the format the teacher gave'] }
      ]
    },
    poem: {
      label: 'Poem',
      name: 'Poetry',
      categories: [
        { name: 'Ideas & Feeling', items: ['The poem has a clear subject or feeling', 'The title connects to the poem'] },
        { name: 'Imagery & Word Choice', items: ['The poem uses details that appeal to the senses', 'The poem uses at least one figure of speech, such as a simile', 'Specific words are used in place of vague ones'] },
        { name: 'Sound & Form', items: ['Lines break at words or pauses that matter', 'The poem uses a sound device, such as rhyme or repetition'] },
        { name: 'Final Polish', items: ['Every word is spelled correctly', 'Capitalization and punctuation are used on purpose'] }
      ]
    },
    summary: {
      label: 'Summary',
      name: 'Summary',
      categories: [
        { name: 'Main Idea', items: ['The first sentence names the title, the author and the main idea', 'The main idea is stated in the writer’s own words'] },
        { name: 'Key Details', items: ['Only the most important events or points are included', 'The details are in the same order as in the text', 'Transitions connect the details'] },
        { name: 'Objectivity', items: ['The summary gives no personal opinion', 'Nothing is added that the text does not say'] },
        { name: 'Length & Conventions', items: ['The summary is much shorter than the original', 'Spelling and punctuation have been checked'] }
      ]
    },
    cer: {
      label: 'Claim, Evidence, Reasoning (CER)',
      name: 'Claim, Evidence, Reasoning',
      categories: [
        { name: 'Claim', items: ['The claim answers the question in one clear sentence', 'The claim is specific, not a vague answer'] },
        { name: 'Evidence', items: ['At least two pieces of evidence support the claim', 'The evidence is specific, such as data, facts or quotations', 'The source of the evidence is named'] },
        { name: 'Reasoning', items: ['The reasoning explains how the evidence supports the claim', 'The reasoning connects the evidence to a rule or a big idea', 'The reasoning does more than repeat the evidence'] }
      ]
    },
    cops: {
      label: 'COPS Editing Checklist',
      name: 'COPS Editing Checklist',
      categories: [
        { name: 'Capitalization', items: ['The first word of every sentence is capitalized', 'Names of people and places are capitalized'] },
        { name: 'Organization', items: ['Each paragraph has one main idea', 'The paragraphs are in an order that makes sense'] },
        { name: 'Punctuation', items: ['Every sentence ends with the right mark', 'Commas and apostrophes are used correctly'] },
        { name: 'Spelling', items: ['Every word is spelled correctly', 'Sound-alike words (their, there, they’re) are used correctly'] }
      ]
    }
  };

  root.PfcTemplates = PfcTemplates;
})(typeof window !== 'undefined' ? window : globalThis);
