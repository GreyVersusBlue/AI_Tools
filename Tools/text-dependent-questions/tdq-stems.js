/* tdq-stems.js — the question stems of 161 Text-Dependent Question Builder (WE02, AI-482).
   Publishes window.TdqStems. Pure data: no storage, no DOM.

   A text-dependent question can be answered only by going back to the text, and each stem here is
   written to fit ANY text of its kind: it names no event, person, fact or place. Three depths:
     find   "Find it":  the answer is on the page; the student points to it, copies it or lists it.
     infer  "Infer it": the answer is not stated; the student puts evidence together.
     judge  "Judge it": the student makes a claim and backs it with the text.
   Nine skills. `argument` is informational only and `character` is literature only: the page never
   offers a pair that has no stems (TdqStems.pairs() says which pairs there are). Informational
   stems never speak of characters or plot; literature stems never of a claim about facts.

   Each skill x depth x kind has four stems, two for grades 6-8 and two for grades 9-12 (192 in all).
   Each question is drawn alone, so no stem refers to an earlier answer or question. A stem has two slots, filled by tdq-core.js: {title} (the text's title set in quotation marks,
   or "the text" when none is typed) and {character} / {character’s} (a typed name, or "the main
   character" when none is typed). A slot is always followed by a space, so a title that ends in ?
   or ! never meets the stem's own punctuation, and no stem begins with a slot.

   A stem's id is skill:depth:kind:n (n counts from 1 within its cell, in the order written below).
   Saved questions remember their id, so APPEND ONLY: never reorder or delete a row.
   Every stem was read by a second model for correctness (HISTORY.md, AI-482). */
(function (global) {
  'use strict';

  var DEPTHS = [
    { key: 'find', label: 'Find it', how: 'The answer is on the page. Students point to it, copy it or list it.' },
    { key: 'infer', label: 'Infer it', how: 'The answer is not stated. Students put clues from the text together.' },
    { key: 'judge', label: 'Judge it', how: 'Students make a claim and back it with evidence from the text.' }
  ];

  var SKILLS = [
    { key: 'main-idea', label: 'Main idea', kinds: ['literature', 'informational'] },
    { key: 'summary', label: 'Summary', kinds: ['literature', 'informational'] },
    { key: 'inference', label: 'Inference', kinds: ['literature', 'informational'] },
    { key: 'theme', label: 'Theme or message', kinds: ['literature', 'informational'] },
    { key: 'character', label: 'Character', kinds: ['literature'] },
    { key: 'word-choice', label: 'Word choice', kinds: ['literature', 'informational'] },
    { key: 'structure', label: 'Structure', kinds: ['literature', 'informational'] },
    { key: 'pov', label: 'Point of view', kinds: ['literature', 'informational'] },
    { key: 'argument', label: 'Argument and evidence', kinds: ['informational'] }
  ];

  var KINDS = [
    { key: 'literature', label: 'Literature (story, poem, drama)' },
    { key: 'informational', label: 'Informational text' }
  ];

  var BANDS = [
    { key: '6-8', label: 'Grades 6-8' },
    { key: '9-12', label: 'Grades 9-12' }
  ];

  /* [skill, depth, kind, band, text], four per skill x depth x kind: two 6-8, then two 9-12. */
  var ROWS = [
    // ---- main idea, literature
    ['main-idea', 'find', 'literature', '6-8', 'Which part of {title} tells you most clearly what it is mostly about? Copy the words.'],
    ['main-idea', 'find', 'literature', '6-8', 'What problem or struggle keeps coming back in {title}? Find two places where it shows up.'],
    ['main-idea', 'find', 'literature', '9-12', 'Which passage in {title} most directly establishes what the work is centrally concerned with? Quote it.'],
    ['main-idea', 'find', 'literature', '9-12', 'What conflict or question does {title} return to again and again? Identify the passages where it recurs.'],
    ['main-idea', 'infer', 'literature', '6-8', 'What do you think {title} is mostly about? Use details from at least two parts of the text to explain.'],
    ['main-idea', 'infer', 'literature', '6-8', 'What ideas, objects or words come up more than once in {title}, and what big idea do they point to?'],
    ['main-idea', 'infer', 'literature', '9-12', 'What central concern does {title} develop, and how do details from different parts of the text build it?'],
    ['main-idea', 'infer', 'literature', '9-12', 'How do the opening and the ending of {title} together point to its central concern? Use evidence.'],
    ['main-idea', 'judge', 'literature', '6-8', 'A classmate says {title} is mostly about one event. Is that enough to explain the whole text? How do you know?'],
    ['main-idea', 'judge', 'literature', '6-8', 'Which details in {title} matter most to its main idea, and which matter least? Defend your choices with the text.'],
    ['main-idea', 'judge', 'literature', '9-12', 'State the main idea of {title}. How well does it account for the whole text and not just one part? Defend your answer with evidence.'],
    ['main-idea', 'judge', 'literature', '9-12', 'Which part of {title} could a reader misread as its main idea, and why would that reading fall short? Use evidence.'],
    // ---- main idea, informational
    ['main-idea', 'find', 'informational', '6-8', 'Which sentence in {title} states the main idea most clearly? Copy it.'],
    ['main-idea', 'find', 'informational', '6-8', 'What is the topic of {title}, and which words in the text tell you?'],
    ['main-idea', 'find', 'informational', '9-12', 'Where does {title} state its central idea most directly? Quote the sentence or sentences.'],
    ['main-idea', 'find', 'informational', '9-12', 'Which sentence in the opening of {title}, if any, tells readers what the rest of the text will explain? Quote it.'],
    ['main-idea', 'infer', 'informational', '6-8', 'What is the main idea of {title}? Use at least two details from the text to explain.'],
    ['main-idea', 'infer', 'informational', '6-8', 'What do the details in {title} add up to? Use the text to explain what they have in common.'],
    ['main-idea', 'infer', 'informational', '9-12', 'How do the details across {title} work together to develop its central idea? Use evidence from at least three places.'],
    ['main-idea', 'infer', 'informational', '9-12', 'What central idea does {title} build even where no single sentence states it? Show how you know with evidence.'],
    ['main-idea', 'judge', 'informational', '6-8', 'Which two details in {title} best support its main idea? Explain why you chose them.'],
    ['main-idea', 'judge', 'informational', '6-8', 'Which detail in {title} supports the main idea least? Explain how you know.'],
    ['main-idea', 'judge', 'informational', '9-12', 'How effectively does {title} support its central idea with the details it chooses? Evaluate with evidence from the text.'],
    ['main-idea', 'judge', 'informational', '9-12', 'Which detail in {title} is most essential to its central idea, and what would be lost without it? Use the text to defend your choice.'],

    // ---- summary, literature
    ['summary', 'find', 'literature', '6-8', 'What are the most important events in {title}, in order? List them using the text.'],
    ['summary', 'find', 'literature', '6-8', 'Where and when does {title} begin, and who is there, if the text tells you? Find the words.'],
    ['summary', 'find', 'literature', '9-12', 'What are the key events of {title}, in the order the text presents them? Cite where each appears.'],
    ['summary', 'find', 'literature', '9-12', 'What situation does {title} open with, and what has changed by the end? Cite the passages for each.'],
    ['summary', 'infer', 'literature', '6-8', 'How would you summarize {title} in three sentences? Use only the most important parts of the text.'],
    ['summary', 'infer', 'literature', '6-8', 'Which event in {title} do the other events depend on? Use the text to explain.'],
    ['summary', 'infer', 'literature', '9-12', 'How would you summarize {title} in two or three sentences without adding your own opinion? Show where each sentence comes from in the text.'],
    ['summary', 'infer', 'literature', '9-12', 'Which events in {title} are essential to a summary because later events depend on them? Show the connections with evidence.'],
    ['summary', 'judge', 'literature', '6-8', 'Which parts of {title} would you keep in a short summary, and which would you leave out? Explain your choices with the text.'],
    ['summary', 'judge', 'literature', '6-8', 'What is the one part of {title} that a summary can never leave out? Defend your choice with the text.'],
    ['summary', 'judge', 'literature', '9-12', 'What would a short summary of {title} have to leave out, and is that loss acceptable? How do you know? Defend your answer with the text.'],
    ['summary', 'judge', 'literature', '9-12', 'Which would make a stronger summary of {title}: one built around its events or one built around its main point? Defend your choice with evidence.'],
    // ---- summary, informational
    ['summary', 'find', 'informational', '6-8', 'What are the key points of {title}? List them in the order the text gives them.'],
    ['summary', 'find', 'informational', '6-8', 'Which facts or examples does {title} give about its most important point? List them.'],
    ['summary', 'find', 'informational', '9-12', 'In what order does {title} present its key points? Cite where each appears.'],
    ['summary', 'find', 'informational', '9-12', 'What does the last paragraph of {title} say about the topic? Cite it.'],
    ['summary', 'infer', 'informational', '6-8', 'How would you summarize {title} in three sentences? Use only the most important points from the text.'],
    ['summary', 'infer', 'informational', '6-8', 'Which points in {title} do the other points depend on? Use the text to show how.'],
    ['summary', 'infer', 'informational', '9-12', 'How would you condense {title} into a short, objective summary? Show how each sentence you write comes from the text.'],
    ['summary', 'infer', 'informational', '9-12', 'How do the key points of {title} connect to one another? Trace the connections with evidence from the text.'],
    ['summary', 'judge', 'informational', '6-8', 'Which facts in {title} belong in a short summary, and which are only extra detail? Explain your choices with the text.'],
    ['summary', 'judge', 'informational', '6-8', 'Which single point in {title} would a summary be wrong to leave out? Defend your choice with the text.'],
    ['summary', 'judge', 'informational', '9-12', 'How complete is a summary of {title} that leaves out its examples and evidence? Judge what is lost, using the text.'],
    ['summary', 'judge', 'informational', '9-12', 'Which would make a stronger summary of {title}: one that follows the order of the text or one organized by its main points? Defend your choice with evidence.'],

    // ---- inference, literature
    ['inference', 'find', 'literature', '6-8', 'Which detail in {title} gives a clue about something the text never says outright? Copy it.'],
    ['inference', 'find', 'literature', '6-8', 'Which words in {title} give a clue about what a person is thinking? Copy them.'],
    ['inference', 'find', 'literature', '9-12', 'Quote two details from {title} that a reader could use to figure out something the text leaves unsaid.'],
    ['inference', 'find', 'literature', '9-12', 'Where does {title} show a feeling or a situation through action or description instead of stating it? Quote the lines.'],
    ['inference', 'infer', 'literature', '6-8', 'What does {title} let you figure out that it never says directly? Use clues from the text to explain.'],
    ['inference', 'infer', 'literature', '6-8', 'What can you tell about how {character} feels at an important moment in {title}? Use clues from the text.'],
    ['inference', 'infer', 'literature', '9-12', 'What does {title} imply about a situation or a relationship that it never states? Combine at least two details to show how you know.'],
    ['inference', 'infer', 'literature', '9-12', 'What does a character’s silence or action at one moment in {title} reveal that the text never states? Use evidence.'],
    ['inference', 'judge', 'literature', '6-8', 'What is one thing {title} hints at but never says? Which clue is the strongest evidence for it, and why?'],
    ['inference', 'judge', 'literature', '6-8', 'Choose a detail in {title} that could be understood in two ways. Which way does the text support better? Explain.'],
    ['inference', 'judge', 'literature', '9-12', 'How well supported is the most important inference a reader can make from {title}? Weigh the evidence for it and against it.'],
    ['inference', 'judge', 'literature', '9-12', 'Where could a reader draw a wrong inference from {title}, and what in the text corrects it? Use evidence.'],
    // ---- inference, informational
    ['inference', 'find', 'informational', '6-8', 'Which fact in {title} could a reader use to figure out something the writer does not state? Copy it.'],
    ['inference', 'find', 'informational', '6-8', 'Which fact in {title} hints at a cause or result the writer does not state? Copy it.'],
    ['inference', 'find', 'informational', '9-12', 'Quote two details from {title} that together point to a conclusion the text does not state.'],
    ['inference', 'find', 'informational', '9-12', 'Which words or phrases in {title} hint at the writer’s view of the topic without stating it? Quote them.'],
    ['inference', 'infer', 'informational', '6-8', 'What can you conclude from {title} that the writer never states directly? Use facts from the text to explain.'],
    ['inference', 'infer', 'informational', '6-8', 'What cause or reason does {title} suggest without stating it? Use facts from the text to explain.'],
    ['inference', 'infer', 'informational', '9-12', 'What conclusion does {title} lead readers toward without stating it? Combine at least two pieces of evidence to show how you know.'],
    ['inference', 'infer', 'informational', '9-12', 'What does the writer of {title} assume the reader already knows, and what in the text shows it?'],
    ['inference', 'judge', 'informational', '6-8', 'What is one conclusion {title} supports but never states? Which fact is the strongest evidence for it, and why?'],
    ['inference', 'judge', 'informational', '6-8', 'Choose a fact in {title} that could lead to two different conclusions. Which one does the text support better? Explain.'],
    ['inference', 'judge', 'informational', '9-12', 'How sound is the conclusion {title} leads most readers toward? Weigh the evidence the text gives for and against it.'],
    ['inference', 'judge', 'informational', '9-12', 'Where might a reader draw an unsupported conclusion from {title}, and what in the text limits it? Use evidence.'],

    // ---- theme, literature
    ['theme', 'find', 'literature', '6-8', 'Which line in {title} sums up what a character or the speaker comes to understand? Copy it.'],
    ['theme', 'find', 'literature', '6-8', 'Which sentence in {title} comes closest to saying what the lesson of the text is? Copy it, or explain why none does.'],
    ['theme', 'find', 'literature', '9-12', 'Which passage near the end of {title} best sums up its larger idea? Quote it.'],
    ['theme', 'find', 'literature', '9-12', 'Where in {title} does a character or speaker state an idea about how people should live or act? Quote it.'],
    ['theme', 'infer', 'literature', '6-8', 'What lesson or message about life does {title} send? Use events from the text to explain.'],
    ['theme', 'infer', 'literature', '6-8', 'What, if anything, does {character} learn by the end of {title}, and how does the text show it?'],
    ['theme', 'infer', 'literature', '9-12', 'What theme does {title} develop, and how do its events, characters and images build it? Cite evidence from at least two places.'],
    ['theme', 'infer', 'literature', '9-12', 'What view of human experience does {title} offer? Show how details across the text shape it.'],
    ['theme', 'judge', 'literature', '6-8', 'Which lesson in {title} does the text develop most strongly? Use the text to defend your choice.'],
    ['theme', 'judge', 'literature', '6-8', 'What lesson does {title} teach, and how well does the text back it up? Explain with evidence.'],
    ['theme', 'judge', 'literature', '9-12', 'How convincingly does {title} develop its theme? Evaluate the evidence the text offers and whether it earns its message.'],
    ['theme', 'judge', 'literature', '9-12', 'Where does {title} complicate or challenge its own message? Cite evidence for what you find.'],
    // ---- theme or message, informational
    ['theme', 'find', 'informational', '6-8', 'What last thought does the writer leave readers with in {title}? Copy the words.'],
    ['theme', 'find', 'informational', '6-8', 'Which sentence in {title} comes closest to saying what readers should take away? Copy it.'],
    ['theme', 'find', 'informational', '9-12', 'Which passages in {title} most directly state what the writer wants readers to understand or do? Quote them.'],
    ['theme', 'find', 'informational', '9-12', 'Which repeated words or ideas in {title} point to a larger message? Quote at least two examples.'],
    ['theme', 'infer', 'informational', '6-8', 'What message does the writer of {title} want readers to take away about the topic? Use facts from the text to explain.'],
    ['theme', 'infer', 'informational', '6-8', 'Why does the topic of {title} matter, according to the clues in the text? Use details to explain.'],
    ['theme', 'infer', 'informational', '9-12', 'How does the writer of {title} connect its topic to a larger issue or question? Show where the text does it.'],
    ['theme', 'infer', 'informational', '9-12', 'What does the writer of {title} want readers to feel, think or do, and what in the text shows it?'],
    ['theme', 'judge', 'informational', '6-8', 'Which idea in {title} is most important for readers to remember? Use the text to defend your choice.'],
    ['theme', 'judge', 'informational', '6-8', 'What message does {title} leave with readers, and how well do its facts back it up? Explain.'],
    ['theme', 'judge', 'informational', '9-12', 'How convincingly does {title} lead readers to its larger message? Evaluate the evidence the text offers.'],
    ['theme', 'judge', 'informational', '9-12', 'Where does {title} stop short of fully supporting its larger message? Cite evidence for what you find.'],

    // ---- character, literature only
    ['character', 'find', 'literature', '6-8', 'Which words in {title} tell you what {character} is like? Copy two.'],
    ['character', 'find', 'literature', '6-8', 'What does {character} say or do at an important moment in {title}? Find the lines.'],
    ['character', 'find', 'literature', '9-12', 'Which passages in {title} give the most direct description of {character}? Quote them.'],
    ['character', 'find', 'literature', '9-12', 'Which passages in {title} show what other characters say or think about {character}? Quote them.'],
    ['character', 'infer', 'literature', '6-8', 'What is {character} like in {title}? Use at least two details from the text to show how you know.'],
    ['character', 'infer', 'literature', '6-8', 'Why does {character} make an important choice in {title}? Use clues from the text to explain.'],
    ['character', 'infer', 'literature', '9-12', 'How, if at all, does {character} change from the beginning to the end of {title}? Use evidence from at least two moments.'],
    ['character', 'infer', 'literature', '9-12', 'What does {character} want in {title}, and what stands in the way? Piece together evidence from the text to show how you know.'],
    ['character', 'judge', 'literature', '6-8', 'Which choice by {character} in {title} is the most important? Use the text to defend your answer.'],
    ['character', 'judge', 'literature', '6-8', 'How well does {character} handle the biggest problem in {title}? Use evidence from the text.'],
    ['character', 'judge', 'literature', '9-12', 'How believable is {character} as a person in {title}? Evaluate with evidence from what the character says, does and thinks.'],
    ['character', 'judge', 'literature', '9-12', 'Which of {character’s} traits matters most to how {title} turns out? Defend your answer with the text.'],

    // ---- word choice, literature
    ['word-choice', 'find', 'literature', '6-8', 'Find a word or phrase in {title} that creates a strong picture in your mind. Copy it.'],
    ['word-choice', 'find', 'literature', '6-8', 'Which words in {title} tell you how a place or a moment feels? Copy two.'],
    ['word-choice', 'find', 'literature', '9-12', 'Identify a figure of speech in {title}, if there is one, such as a simile, a metaphor or personification, and quote it.'],
    ['word-choice', 'find', 'literature', '9-12', 'Which words in {title} repeat or echo each other? Quote them.'],
    ['word-choice', 'infer', 'literature', '6-8', 'Choose one word or phrase in {title}. Why do you think the author chose it? Explain what it makes you picture or feel.'],
    ['word-choice', 'infer', 'literature', '6-8', 'What does one figure of speech in {title} help you understand? Explain with the words from the text.'],
    ['word-choice', 'infer', 'literature', '9-12', 'How does the author’s diction in {title} shape the tone of one passage? Analyze two or three words.'],
    ['word-choice', 'infer', 'literature', '9-12', 'What associations does a key word or phrase in {title} carry beyond its plain meaning? Explain with evidence.'],
    ['word-choice', 'judge', 'literature', '6-8', 'Which word or phrase in {title} does the most to help the reader picture a scene? Explain why it works best.'],
    ['word-choice', 'judge', 'literature', '6-8', 'Which words in {title} could be changed without changing the meaning, and which could not? Explain how you know.'],
    ['word-choice', 'judge', 'literature', '9-12', 'How effective is the author’s language in one passage of {title}? Evaluate with evidence from the words themselves.'],
    ['word-choice', 'judge', 'literature', '9-12', 'Which word choice in {title} is most essential to its tone or meaning, and what would change if it were replaced? Defend your answer.'],
    // ---- word choice, informational
    ['word-choice', 'find', 'informational', '6-8', 'Find a word or phrase in {title} that the writer explains. Copy it and the words that explain it.'],
    ['word-choice', 'find', 'informational', '6-8', 'Which words in {title} are special to its topic? Copy two and tell what each names.'],
    ['word-choice', 'find', 'informational', '9-12', 'Identify a key term in {title} that the writer defines or repeats, and quote the definition or the repetitions.'],
    ['word-choice', 'find', 'informational', '9-12', 'Which words in {title} give the topic a positive or a negative feeling? Quote them.'],
    ['word-choice', 'infer', 'informational', '6-8', 'What does one hard word in {title} mean? Use the words around it to explain how you know.'],
    ['word-choice', 'infer', 'informational', '6-8', 'Choose one word or phrase in {title}. Why do you think the writer chose it? Explain what it makes the reader think or feel.'],
    ['word-choice', 'infer', 'informational', '9-12', 'What tone does the writer set in {title}, and which specific words create it? Analyze two or three.'],
    ['word-choice', 'infer', 'informational', '9-12', 'How does the connotation of a key word or phrase in {title} shape what the reader believes about the topic? Explain with evidence.'],
    ['word-choice', 'judge', 'informational', '6-8', 'Which word or phrase in {title} does the most to help the reader understand the topic? Explain why it works best.'],
    ['word-choice', 'judge', 'informational', '6-8', 'Which words in {title} are precise and which are vague? Explain how you can tell.'],
    ['word-choice', 'judge', 'informational', '9-12', 'How precise is the vocabulary in one passage of {title}? Evaluate what the specific words add, with evidence.'],
    ['word-choice', 'judge', 'informational', '9-12', 'Which word choice in {title} most affects how objective or persuasive the writer sounds? Defend your answer with the text.'],

    // ---- structure, literature
    ['structure', 'find', 'literature', '6-8', 'What happens at the beginning, the middle and the end of {title}? Find the part of the text for each.'],
    ['structure', 'find', 'literature', '6-8', 'Where is the biggest problem or turning point in {title}? Find the place.'],
    ['structure', 'find', 'literature', '9-12', 'How is {title} divided (into chapters, stanzas, scenes or sections), if at all, and what is in each part? Cite the divisions.'],
    ['structure', 'find', 'literature', '9-12', 'Where, if anywhere, does {title} shift in time, place or point of view? Identify the lines or passages.'],
    ['structure', 'infer', 'literature', '6-8', 'Why do you think the author put the parts of {title} in this order? Use the text to explain.'],
    ['structure', 'infer', 'literature', '6-8', 'How does the beginning of {title} connect to the end? Use details from both parts to explain.'],
    ['structure', 'infer', 'literature', '9-12', 'How does the order in which {title} reveals information shape what the reader understands at each point? Cite evidence.'],
    ['structure', 'infer', 'literature', '9-12', 'If {title} shifts in time or place, what does the shift do to the meaning of what follows? Show how you know.'],
    ['structure', 'judge', 'literature', '6-8', 'Which matters most to the whole of {title}: the beginning, the middle or the end? Defend your choice with evidence.'],
    ['structure', 'judge', 'literature', '6-8', 'How well do the parts of {title} fit together? Use evidence to explain.'],
    ['structure', 'judge', 'literature', '9-12', 'How effective is the way {title} is organized? Evaluate with evidence how the structure adds to its meaning.'],
    ['structure', 'judge', 'literature', '9-12', 'What would change in {title} if two of its major parts traded places? Use the text to defend your answer.'],
    // ---- structure, informational
    ['structure', 'find', 'informational', '6-8', 'What are the main sections of {title}, and what does each one cover? Find the headings or first sentences.'],
    ['structure', 'find', 'informational', '6-8', 'Which words in {title}, such as first, because or in contrast, show how its ideas are connected? Copy two.'],
    ['structure', 'find', 'informational', '9-12', 'Which structure does {title} use, such as cause and effect, compare and contrast, sequence, or problem and solution? Cite the signal words or sentences.'],
    ['structure', 'find', 'informational', '9-12', 'Where does {title} move from one main idea to the next? Identify the transitions or headings.'],
    ['structure', 'infer', 'informational', '6-8', 'Why do you think the writer put the sections of {title} in this order? Use the text to explain.'],
    ['structure', 'infer', 'informational', '6-8', 'How does the first paragraph of {title} connect to the last? Use details from both to explain.'],
    ['structure', 'infer', 'informational', '9-12', 'How does the organization of {title} help the reader follow a complex idea? Cite evidence from at least two sections.'],
    ['structure', 'infer', 'informational', '9-12', 'How do the sections of {title} build on one another, if they do? Show the connections with evidence.'],
    ['structure', 'judge', 'informational', '6-8', 'Which section of {title} is the most important to the whole text? Defend your choice with evidence.'],
    ['structure', 'judge', 'informational', '6-8', 'How well do the sections of {title} fit together? Use evidence to explain.'],
    ['structure', 'judge', 'informational', '9-12', 'How effective is the structure {title} uses for its purpose? Evaluate with evidence from the text.'],
    ['structure', 'judge', 'informational', '9-12', 'What would be gained or lost if the writer of {title} had organized it differently? Use the text to defend your answer.'],

    // ---- point of view, literature
    ['pov', 'find', 'literature', '6-8', 'Who is telling or speaking in {title}: a character, a speaker, or a voice outside the action? Find words that show it.'],
    ['pov', 'find', 'literature', '6-8', 'Which words in {title} show whether it is told in first person (I, we) or third person (he, she, they)? Copy two.'],
    ['pov', 'find', 'literature', '9-12', 'From what point of view is {title} told, and which passages show it? Quote two.'],
    ['pov', 'find', 'literature', '9-12', 'Where, if anywhere, in {title} does the narrator or speaker tell you what a character thinks or feels inside? Quote the lines.'],
    ['pov', 'infer', 'literature', '6-8', 'How would {title} be different if someone else told it? Use details from the text to explain.'],
    ['pov', 'infer', 'literature', '6-8', 'What does the narrator or speaker of {title} know, and what do they not know? Use clues from the text to explain.'],
    ['pov', 'infer', 'literature', '9-12', 'How does the narrator’s or speaker’s perspective shape what the reader learns and does not learn in {title}? Use evidence from the text.'],
    ['pov', 'infer', 'literature', '9-12', 'How does the narrator or speaker of {title} seem to want the reader to see {character}? Show what in the text tells you.'],
    ['pov', 'judge', 'literature', '6-8', 'Would {title} work better if another voice told it? How do you know? Defend your answer with the text.'],
    ['pov', 'judge', 'literature', '6-8', 'Does the point of view in {title} make {character} easier or harder to trust? How do you know? Defend your answer with the text.'],
    ['pov', 'judge', 'literature', '9-12', 'How reliable is the narrator or speaker of {title}? Evaluate with evidence from the text.'],
    ['pov', 'judge', 'literature', '9-12', 'How effective is the point of view in {title}? Judge what it adds and what it hides, with evidence.'],
    // ---- point of view (the writer's perspective), informational
    ['pov', 'find', 'informational', '6-8', 'Which words in {title} tell you who is writing and why the writer cares about the topic, if the text tells you? Copy them.'],
    ['pov', 'find', 'informational', '6-8', 'Which words in {title} show whether the writer speaks as I or we, talks to the reader as you, or stays out of the text? Copy examples, if any.'],
    ['pov', 'find', 'informational', '9-12', 'Which passages in {title} reveal the writer’s perspective or purpose? Quote two.'],
    ['pov', 'find', 'informational', '9-12', 'Where, if anywhere, does {title} present a view other than the writer’s own? Quote it.'],
    ['pov', 'infer', 'informational', '6-8', 'What does the writer of {title} think about the topic? Use details from the text to explain.'],
    ['pov', 'infer', 'informational', '6-8', 'How would {title} be different if someone with another view wrote it? Use details from the text to explain.'],
    ['pov', 'infer', 'informational', '9-12', 'How does the writer’s perspective shape what {title} includes and what it leaves out? Use evidence from the text.'],
    ['pov', 'infer', 'informational', '9-12', 'What background, interests or purpose does the writer of {title} seem to bring to the topic? Show how you know with evidence.'],
    ['pov', 'judge', 'informational', '6-8', 'How fair is the writer of {title} to different sides of the topic? Use evidence from the text.'],
    ['pov', 'judge', 'informational', '6-8', 'Does the writer of {title} rely more on facts or on opinion to make the point? How do you know? Use the text to judge whether that choice works.'],
    ['pov', 'judge', 'informational', '9-12', 'How does the writer’s perspective affect how trustworthy {title} is? Evaluate with evidence from the text.'],
    ['pov', 'judge', 'informational', '9-12', 'How effective is the writer’s stance in {title} for the audience it seems written for? Judge with evidence from the text.'],

    // ---- argument and evidence, informational only
    ['argument', 'find', 'informational', '6-8', 'What claim does the writer make in {title}? Find the sentence that states it.'],
    ['argument', 'find', 'informational', '6-8', 'What reasons or facts does the writer of {title} give to support the claim? List them from the text.'],
    ['argument', 'find', 'informational', '9-12', 'Where does {title} state its main claim, and what evidence does it offer for it? Quote both.'],
    ['argument', 'find', 'informational', '9-12', 'Which counterclaim or opposing view, if any, does {title} mention? Quote the passage.'],
    ['argument', 'infer', 'informational', '6-8', 'Choose one fact or example in {title}. Why do you think the writer included it? Use the text to explain.'],
    ['argument', 'infer', 'informational', '6-8', 'Which reasons in {title} seem meant to change readers’ minds? Use the text to explain how you know.'],
    ['argument', 'infer', 'informational', '9-12', 'How does the writer of {title} connect the evidence to the claim? Trace the reasoning with evidence from the text.'],
    ['argument', 'infer', 'informational', '9-12', 'What must a reader accept for the writer’s claim in {title} to hold? Show where the text relies on it.'],
    ['argument', 'judge', 'informational', '6-8', 'Which reason in {title} is the strongest, and which is the weakest? Explain how you know.'],
    ['argument', 'judge', 'informational', '6-8', 'How well does the writer of {title} prove the claim? Use evidence from the text to explain.'],
    ['argument', 'judge', 'informational', '9-12', 'How sound is the reasoning in {title}? Evaluate whether the evidence is relevant and sufficient, citing the text.'],
    ['argument', 'judge', 'informational', '9-12', 'How well does {title} answer the strongest objection to its claim, if it addresses one at all? Evaluate with evidence from the text.']
  ];

  /* Near twins: two stems of one cell that ask almost the same thing. generate() never deals one while the
     other is in the list, unless nothing else is left (so Both bands never puts a pair side by side). */
  var TWINS = [
    ['main-idea:find:literature:1', 'main-idea:find:literature:3'],
    ['main-idea:find:literature:2', 'main-idea:find:literature:4'],
    ['main-idea:find:informational:1', 'main-idea:find:informational:3'],
    ['summary:find:literature:1', 'summary:find:literature:3'],
    ['summary:infer:literature:1', 'summary:infer:literature:3'],
    ['summary:infer:literature:2', 'summary:infer:literature:4'],
    ['inference:infer:literature:1', 'inference:infer:literature:3'],
    ['inference:infer:informational:1', 'inference:infer:informational:3'],
    ['argument:find:informational:1', 'argument:find:informational:3']
  ];
  var TWIN_OF = {};
  TWINS.forEach(function (p) { TWIN_OF[p[0]] = p[1]; TWIN_OF[p[1]] = p[0]; });

  var STEMS = [], seen = {};
  ROWS.forEach(function (r) {
    var cell = r[0] + ':' + r[1] + ':' + r[2];
    seen[cell] = (seen[cell] || 0) + 1;
    STEMS.push({ id: cell + ':' + seen[cell], skill: r[0], depth: r[1], kind: r[2], band: r[3], text: r[4] });
  });

  function skillOf(key) { for (var i = 0; i < SKILLS.length; i++) if (SKILLS[i].key === key) return SKILLS[i]; return null; }
  function depthOf(key) { for (var i = 0; i < DEPTHS.length; i++) if (DEPTHS[i].key === key) return DEPTHS[i]; return null; }
  function byId(id) { for (var i = 0; i < STEMS.length; i++) if (STEMS[i].id === id) return STEMS[i]; return null; }
  /** The skills that have stems for `kind` (all of them when kind is omitted), in the page's order. */
  function skillsFor(kind) {
    return SKILLS.filter(function (s) { return !kind || s.kinds.indexOf(kind) !== -1; });
  }
  /** Every [skill, kind] pair that has stems, as 'skill:kind' keys. */
  function pairs() {
    var out = [];
    SKILLS.forEach(function (s) { s.kinds.forEach(function (k) { out.push(s.key + ':' + k); }); });
    return out;
  }

  global.TdqStems = {
    TWINS: TWINS, TWIN_OF: TWIN_OF, DEPTHS: DEPTHS, SKILLS: SKILLS, KINDS: KINDS, BANDS: BANDS, STEMS: STEMS,
    skillOf: skillOf, depthOf: depthOf, byId: byId, skillsFor: skillsFor, pairs: pairs
  };
})(typeof window !== 'undefined' ? window : globalThis);
