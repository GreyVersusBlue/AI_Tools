/* sfpt-board.js — the display board checklist (073, S28 part 3).
   Publishes window.FairBoard (globalThis in Node).

     FairBoard.PANELS  -> [{ id, name, items: [{ id, name, look }] }], left, center, right, then the
                          strip along the bottom of the board
     FairBoard.items() -> every item in order, each with its panel's id and name

   Pure data. The page draws a small tri-fold diagram from PANELS and a checklist under it; the
   ticks a teacher makes in "Project view" while walking the room live in memory only and are
   never stored (they are about one student's board, and this field is not a gradebook). */
(function (root) {
  'use strict';

  var PANELS = [
    { id: 'left', name: 'Left panel', items: [
      { id: 'question', name: 'Question', look: 'A testable question, written as a question.' },
      { id: 'hypothesis', name: 'Hypothesis', look: 'A prediction that answers the question and gives a reason.' },
      { id: 'background', name: 'Background', look: 'A few facts from research that explain the science behind the question.' }
    ] },
    { id: 'centre', name: 'Center panel', items: [
      { id: 'title', name: 'Title', look: 'Large enough to read from across the room; says what was tested.' },
      { id: 'table', name: 'Data table', look: 'Columns labeled, with units, and every trial recorded.' },
      { id: 'graph', name: 'Graph with labeled axes and units', look: 'A title, both axes labeled with units, and the right kind of graph (bar for categories, line for change over a range).' }
    ] },
    { id: 'right', name: 'Right panel', items: [
      { id: 'results', name: 'Results', look: 'What the data shows, in words, without explaining why yet.' },
      { id: 'conclusion', name: 'Conclusion', look: 'Says whether the hypothesis was supported, using the data as evidence.' },
      { id: 'next', name: 'Next steps', look: 'Sources of error, what could be improved, and what to test next.' }
    ] },
    { id: 'bottom', name: 'Along the bottom', items: [
      { id: 'materials', name: 'Materials', look: 'A list with amounts or sizes.' },
      { id: 'procedure', name: 'Procedure', look: 'Numbered steps someone else could follow.' },
      { id: 'photos', name: 'Photos', look: 'Pictures of the experiment, each with a caption; no faces without permission.' },
      { id: 'references', name: 'References', look: 'The sources used for the background research.' }
    ] }
  ];

  function items() {
    var out = [];
    PANELS.forEach(function (p) {
      p.items.forEach(function (it) { out.push({ id: p.id + '.' + it.id, panel: p.id, panelName: p.name, name: it.name, look: it.look }); });
    });
    return out;
  }

  root.FairBoard = { PANELS: PANELS, items: items };
})(typeof window !== 'undefined' ? window : globalThis);
