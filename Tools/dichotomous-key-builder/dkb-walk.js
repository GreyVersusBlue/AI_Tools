/* dkb-walk.js — 057 Dichotomous Key Builder's walk through a key
 * (improvement list S21, part 3).
 *
 * The page's "Walk a specimen through the key" card and the projected walk
 * (dkb-present.js) follow a key the same way, so the rules live here once.
 * They were the page's traceState / normalizeTrace / stepNumber, moved out
 * with their behaviour unchanged (smoke-trace-path.mjs holds the card).
 *
 * A trace is the couplets chosen so far, [{ stepId, letter }]. The couplet
 * descriptions are free text, so nothing here decides whether "has a
 * backbone" is true of a specimen: the teacher answers, and this follows the
 * links and stops with a reason: a result, a dead end, or a loop back to a
 * step this route already visited.
 *
 *   DkbWalk.stepById(steps, id)        the step, or null
 *   DkbWalk.stepNumber(steps, id)      1-based number, or '?'
 *   DkbWalk.normalize(steps, trace)    the longest prefix of trace that still
 *                                      follows the key (an edit can strand one)
 *   DkbWalk.state(steps, trace)        { kind: 'empty' | 'ask' | 'result' |
 *                                      'dead-end' | 'loop', step?, choice?, label? }
 *   DkbWalk.text(choice, field)        a choice's field as a string, '' when
 *                                      missing (a key saved by an older page,
 *                                      or typed into a file, may lack one)
 *   DkbWalk.specimens(steps)           every example specimen of every result
 *                                      route from step 1 reaches, once each,
 *                                      as { name, result, label }
 *
 * Pure: no DOM, no storage. Loaded by the page with a classic <script> and by
 * the Node suite through vm, so it sets a global and exports nothing else. */
(function (root) {
  'use strict';

  function text(choice, field) {
    var v = choice && typeof choice === 'object' ? choice[field] : '';
    return v == null ? '' : String(v);
  }

  function stepById(steps, id) {
    for (var i = 0; i < steps.length; i++) if (steps[i] && steps[i].id === id) return steps[i];
    return null;
  }

  function stepNumber(steps, id) {
    for (var i = 0; i < steps.length; i++) if (steps[i] && steps[i].id === id) return i + 1;
    return '?';
  }

  function normalize(steps, trace) {
    var expected = steps.length ? steps[0].id : '';
    var kept = [];
    for (var i = 0; i < (trace || []).length; i++) {
      var entry = trace[i];
      if (!entry || !expected || entry.stepId !== expected) break;
      var step = stepById(steps, entry.stepId);
      if (!step || (entry.letter !== 'a' && entry.letter !== 'b')) break;
      kept.push(entry);
      expected = text(step[entry.letter], 'leadsTo');
    }
    return kept;
  }

  /* Where a (normalized) route stands: a step to answer, an ending, or a
     problem worth naming. */
  function state(steps, trace) {
    if (!steps.length) return { kind: 'empty' };
    if (!trace.length) return { kind: 'ask', step: steps[0] };
    var last = trace[trace.length - 1];
    var step = stepById(steps, last.stepId);
    var choice = step[last.letter] || {};
    var label = stepNumber(steps, step.id) + last.letter;
    var leadsTo = text(choice, 'leadsTo');
    if (!leadsTo) {
      if (text(choice, 'result').trim()) return { kind: 'result', choice: choice, label: label };
      return { kind: 'dead-end', label: label };
    }
    var next = stepById(steps, leadsTo);
    if (!next) return { kind: 'dead-end', label: label };
    if (trace.some(function (t) { return t.stepId === next.id; })) return { kind: 'loop', step: next, label: label };
    return { kind: 'ask', step: next };
  }

  function splitExamples(s) {
    return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  }

  /* Depth-first from step 1, each step once (so a loop cannot run forever),
     in the order a reader meets the results. A name listed under two results
     is kept at the first, which is the one a walk would meet. */
  function specimens(steps) {
    var out = [], seenStep = {}, seenName = {};
    if (!steps.length) return out;
    (function visit(step) {
      if (!step || seenStep[step.id]) return;
      seenStep[step.id] = true;
      ['a', 'b'].forEach(function (L) {
        var c = step[L];
        var to = text(c, 'leadsTo');
        if (to) { visit(stepById(steps, to)); return; }
        var result = text(c, 'result').trim();
        if (!result) return;
        splitExamples(text(c, 'examples')).forEach(function (name) {
          var k = name.toLowerCase();
          if (seenName[k]) return;
          seenName[k] = true;
          out.push({ name: name, result: result, label: stepNumber(steps, step.id) + L });
        });
      });
    })(steps[0]);
    return out;
  }

  root.DkbWalk = {
    text: text, stepById: stepById, stepNumber: stepNumber,
    normalize: normalize, state: state, specimens: specimens, splitExamples: splitExamples
  };
})(typeof window !== 'undefined' ? window : globalThis);
