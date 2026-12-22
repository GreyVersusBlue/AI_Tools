/* ep-stems.js — the word bank of 157 Essay Planner (WE03, AI-456). Publishes
   window.EpStems. Pure data: no storage, no DOM.

   HOOKS: six ways to open an essay, each with a one-line how-to and an example
   (invented, or a plain true fact or an old saying nobody owns; no quotation is
   given to a person). TRANSITIONS: six purposes (add, contrast, cause, example,
   sequence, conclude), eight each, 48 in all. Each one ends with a comma, or
   with "that" or "why", so a body paragraph's claim follows it as a clause
   ("Furthermore, recess helps ...", "That is why recess helps ..."). A
   transition that needed a noun after it ("Consider", "One example is") was left
   out for that reason. QUOTE_FRAMES: six "introduce, cite, explain" frames: what
   comes before the quotation, and what opens the explanation after it. The
   source goes in brackets after the quotation. CONCLUSIONS: five moves; a stem
   (or '') opens the writer's sentence, and every stem takes a whole clause.

   GROUPS are the five colour families of the outline, each with the border style
   that tells it apart in greyscale; KINDS says which family a part belongs to.
   Every word here was checked by a second model (HISTORY.md, AI-456). */
(function (global) {
  'use strict';

  var HOOKS = [
    { key: 'question', label: 'Question', how: 'Ask a question the reader will want answered.',
      example: 'What would you do with one more hour of sleep every morning?' },
    { key: 'fact', label: 'Surprising fact', how: 'Open with a true fact or number that makes the reader stop.',
      example: 'Venus takes longer to spin once on its axis than to travel once around the Sun.' },
    { key: 'story', label: 'Short story', how: 'Tell a very short scene, true or realistic, that leads to your topic.',
      example: 'Last Monday, Sam ran down the hall with half a breakfast bar in his hand, sure the late bell had already rung.' },
    { key: 'quotation', label: 'Quotation or saying', how: 'Open with a saying or a line from a text, and say where it comes from.',
      example: 'An old saying goes, "Many hands make light work."' },
    { key: 'bold', label: 'Bold statement', how: 'Make a strong statement that some readers may want to argue with.',
      example: 'Every student deserves a quiet place to read at school.' },
    { key: 'picture', label: 'Picture this', how: 'Ask the reader to imagine a scene that fits your topic.',
      example: 'Imagine finishing your homework before dinner, with time left over to read a book you chose yourself.' }
  ];

  var TRANSITIONS = [
    { key: 'add', label: 'Add an idea', items: [
      'In addition,', 'Also,', 'Furthermore,', 'Moreover,', 'Another important point is that', 'Beyond that,', 'On top of that,', 'Equally important,'] },
    { key: 'contrast', label: 'Show a contrast', items: [
      'However,', 'On the other hand,', 'In contrast,', 'Even so,', 'Nevertheless,', 'Despite this,', 'Still,', 'At the same time,'] },
    { key: 'cause', label: 'Show a cause or result', items: [
      'As a result,', 'Because of this,', 'For this reason,', 'Therefore,', 'Consequently,', 'Thus,', 'That is why', 'Due to this,'] },
    { key: 'example', label: 'Give an example', items: [
      'For example,', 'For instance,', 'To illustrate,', 'In particular,', 'Specifically,', 'As an example,', 'To give an example,', 'In this case,'] },
    { key: 'sequence', label: 'Put things in order', items: [
      'To begin with,', 'First,', 'Second,', 'Next,', 'Then,', 'After that,', 'Last,', 'Finally,'] },
    { key: 'conclude', label: 'Wrap up', items: [
      'In conclusion,', 'To sum up,', 'In summary,', 'All in all,', 'Overall,', 'In short,', 'For all these reasons,', 'As this essay has shown,'] }
  ];

  var QUOTE_FRAMES = [
    { key: 'writes', label: 'The author writes', introduce: 'The author writes,', explain: 'This shows that ...',
      example: 'The author writes, "The old dog waited by the gate every evening" (page 12). This shows that the dog is loyal.' },
    { key: 'according', label: 'According to the text', introduce: 'According to the text,', explain: 'This suggests that ...',
      example: 'According to the text, "the river rose a foot overnight" (page 40). This suggests that the storm was serious.' },
    { key: 'passage', label: 'In the passage', introduce: 'In the passage, we read,', explain: 'In other words, ...',
      example: 'In the passage, we read, "Nobody had ever seen the lake so still" (page 8). In other words, the lake was calm that morning.' },
    { key: 'example', label: 'One example', introduce: 'One example comes from the text:', explain: 'This matters because ...',
      example: 'One example comes from the text: "She gave away her only umbrella" (page 22). This matters because it shows she is generous.' },
    { key: 'states', label: 'The text states that', introduce: 'The text states that', explain: 'This helps explain why ...',
      example: 'The text states that "the bridge was closed for repairs" (page 31). This helps explain why the family was late.' },
    { key: 'putsit', label: 'As the author puts it', introduce: 'As the author puts it,', explain: 'This detail suggests that ...',
      example: 'As the author puts it, "the kitchen smelled like home" (page 5). This detail suggests that the narrator feels safe there.' }
  ];

  var CONCLUSIONS = [
    { key: 'restate', label: 'Restate the thesis', how: 'Say your main claim again in new words.', stem: 'In conclusion, ...',
      example: 'In conclusion, a longer recess would help students learn.' },
    { key: 'summarize', label: 'Sum up the reasons', how: 'Name your reasons again in one sentence.', stem: 'To sum up, ...',
      example: 'To sum up, a longer recess gives students time to move, to rest, and to make friends.' },
    { key: 'sowhat', label: 'Say why it matters', how: 'Tell the reader why your claim is important.', stem: 'This matters because ...',
      example: 'This matters because students who feel rested and happy are ready to learn.' },
    { key: 'action', label: 'Ask the reader to act', how: 'Write one sentence that tells the reader what to do next.', stem: '',
      example: 'Talk to the principal about adding ten minutes to recess.' },
    { key: 'echo', label: 'Return to the opening', how: 'Go back to your hook and finish its story or answer its question.', stem: 'To return to the opening, ...',
      example: 'To return to the opening, ten more minutes of recess could make every afternoon better.' }
  ];

  /* The five colour families of the outline, in the order the legend shows
     them, each with the border style that tells it apart on a greyscale print. */
  var GROUPS = [
    { key: 'opening', label: 'Hook and thesis', border: 'solid' },
    { key: 'claim', label: 'Body claim', border: 'double' },
    { key: 'evidence', label: 'Evidence', border: 'dashed' },
    { key: 'explain', label: 'Explanation', border: 'dotted' },
    { key: 'closing', label: 'Conclusion', border: 'groove' }
  ];
  var KIND_GROUP = { hook: 'opening', thesis: 'opening', claim: 'claim', evidence: 'evidence', explanation: 'explain', conclusion: 'closing' };

  function find(list, key) {
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }
  function isTransition(t) {
    return TRANSITIONS.some(function (p) { return p.items.indexOf(t) > -1; });
  }
  function purposeOf(t) {
    for (var i = 0; i < TRANSITIONS.length; i++) if (TRANSITIONS[i].items.indexOf(t) > -1) return TRANSITIONS[i].key;
    return '';
  }

  global.EpStems = {
    HOOKS: HOOKS,
    TRANSITIONS: TRANSITIONS,
    QUOTE_FRAMES: QUOTE_FRAMES,
    CONCLUSIONS: CONCLUSIONS,
    GROUPS: GROUPS,
    KIND_GROUP: KIND_GROUP,
    hook: function (k) { return find(HOOKS, k); },
    frame: function (k) { return find(QUOTE_FRAMES, k); },
    conclusion: function (k) { return find(CONCLUSIONS, k); },
    group: function (k) { return find(GROUPS, k); },
    isTransition: isTransition,
    purposeOf: purposeOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
