/* mdg-bank.js — 026's "Add to question bank" (wishlist WM21, AI-474). Publishes window.MathDrillBank
   (globalThis in Node; the pure suites read it from a vm).

   A bank question has to stand ALONE: it is read on 030's board, 007's picker and a student's screen
   with no worksheet in front of it. The sheet's problems do not: the algebra types print their
   directions once above the problems, an arithmetic problem is "7 + 5 = _____", an equation's blank
   says nothing about what to find. So this turns each problem into a prompt that carries its own
   directions, has no blank to fill in, and an answer in the form the answer key prints:

     "Add: 7 + 5"                      "12"
     "Solve for x: 7x = 35"            "x = 5"
     "Simplify (x term first): 8 − 3x − 6x + 3"      "−9x + 11"
     "Solve: 12 − 4x ≥ −16"            "x ≤ 7"

   Plain text only: a fraction is "3/4", an exponent a raised digit, a minus the sign the sheet prints.
   Pure: no DOM, no storage, no draw. The sheet and its key are not touched; this only reads the problems
   the page already made. Used by 026 (the button) and by Tools/share/test/math-bank-senders.test.mjs. */
(function (root) {
  'use strict';

  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sup(s) { return String(s).replace(/[0-9-]/g, function (c) { return SUP[c]; }); }

  var VERB = { add: 'Add', subtract: 'Subtract', multiply: 'Multiply', divide: 'Divide' };

  /** A line's trailing blank taken off: "= _____", "x = _____", "m = _____", "  _____", "$_____ per pound" is handled by its own rule. */
  function stripBlank(line) {
    var s = String(line);
    s = s.replace(/\s*:?\s*_____\s*and\s*_____\s*$/, '');                         // "...?  _____ and _____"
    s = s.replace(/\s+(?:[A-Za-z]|f\([^)]*\))?\s*=?\s*_____\s*$/, '');          // " = _____", "   x = _____", " m = _____", ":  _____"
    s = s.replace(/\s*=\s*_____\s*$/, '');
    s = s.replace(/\s*_____\s*$/, '');
    s = s.replace(/\s*:\s*$/, '');                                                // "Evaluate 2x + 7 for x = 9:" -> no colon
    return s.trim();
  }

  function text(p) { return String(p.answerText != null ? p.answerText : p.answer); }
  /** What the answer key prints for the problem (026's keyLine without the markup). */
  function keyOf(p) { return String(p.keyText != null ? p.keyText : text(p)); }

  /** One problem as { prompt, answer }. Never throws; a problem it does not know gives null. */
  function one(p, template) {
    if (!p || typeof p !== 'object') return null;
    /* A fraction sheet's problems are add / subtract / multiply / divide like any other: it is the TEMPLATE that says they are fractions. */
    var op = template && /^(fraction|fracmuldiv|integer|decimal|intdiv)$/.test(template.operation) ? template.operation : p.op, a, b, line, m, prompt;
    /* The algebra types: the sheet's own `line` already holds its directions ("Simplify (x term first): ..."). */
    if (p.across && p.line) {
      m = /^If (.*), then (f\(.*\)) = _____$/.exec(String(p.line));              // "If f(x) = x + 6, then f(−3) = _____"
      if (m) return { prompt: 'If ' + m[1] + ', find ' + m[2], answer: keyOf(p) };
      /* The blank is the last piece the sheet printed as one (parts: 'b'); taking it off by its own text, never by a pattern, so a
         term that is a bare x ("8x + 8 + x = _____") is not mistaken for the "x =" that leads into the blank. */
      var blank = '', bi;
      for (bi = (p.parts || []).length - 1; bi >= 0; bi--) if (p.parts[bi][0] === 'b') { blank = String(p.parts[bi][1]); break; }
      var ln = String(p.line);
      if (!blank || ln.slice(-blank.length) !== blank) return null;
      prompt = ln.slice(0, -blank.length).replace(/[\s:]+$/, '');
      if (p.note) prompt += '. ' + String(p.note).replace(/\.$/, '') + '.';
      return { prompt: prompt, answer: keyOf(p) };
    }
    if (op === 'add' || op === 'subtract' || op === 'multiply' || op === 'divide' || op === 'integer' || op === 'decimal' || op === 'intdiv') {
      a = p.aText != null ? p.aText : p.a; b = p.bText != null ? p.bText : p.b;
      var verb = op === 'intdiv' ? 'Divide' : op === 'integer' || op === 'decimal' ? 'Compute' : VERB[op];
      if (op === 'integer' || op === 'decimal') {
        var w = { '+': 'Add', '−': 'Subtract', '-': 'Subtract', '×': 'Multiply' }[p.symbol];
        if (w) verb = w;
      }
      return { prompt: verb + ': ' + a + ' ' + p.symbol + ' ' + b, answer: text(p) };
    }
    if (op === 'fraction') {
      return { prompt: (p.symbol === '+' ? 'Add' : 'Subtract') + ' the fractions and write the answer in simplest form: ' + p.aText + ' ' + p.symbol + ' ' + p.bText, answer: text(p) };
    }
    if (op === 'fracmuldiv') {
      return { prompt: (p.symbol === '×' ? 'Multiply' : 'Divide') + ' the fractions and write the answer in simplest form: ' + p.aText + ' ' + p.symbol + ' ' + p.bText, answer: text(p) };
    }
    if (op === 'percent') return { prompt: 'Find ' + p.aText + ' of ' + p.bText, answer: text(p) };
    if (op === 'ooo') return { prompt: 'Evaluate, following the order of operations: ' + p.expr, answer: text(p) };
    if (op === 'exponent') {
      m = /^(.*)\^(-?\d+)$/.exec(String(p.expr));
      return { prompt: 'Evaluate: ' + (m ? m[1] + sup(m[2]) : p.expr), answer: text(p) };
    }
    if (op === 'equation' || op === 'twostep') {
      return { prompt: 'Solve for x: ' + p.expr, answer: keyOf(p) };
    }
    if (op === 'distribute' || op === 'evaluate' || op === 'scinot') return { prompt: stripBlank(p.line), answer: text(p) };
    if (op === 'sqrt') {
      if (p.form === 'between') return { prompt: stripBlank(p.line), answer: text(p) };
      return { prompt: 'Find the square root: ' + String(p.expr), answer: text(p) };
    }
    if (op === 'unitrate') {
      line = String(p.line);
      if (p.form === 'rate') {
        m = /^(.*?)\s*=\s*(\$?)_____\s*(.*)$/.exec(line);
        if (m) return { prompt: 'Find the unit rate (' + (m[2] ? 'in dollars ' : '') + m[3] + '): ' + m[1], answer: keyOf(p) };
      }
      return { prompt: 'Solve the proportion for x: ' + stripBlank(line), answer: keyOf(p) };
    }
    return null;
  }

  /** The sheet's problems as bank items: [{ prompt, answer, unit, tags }]. `template` is { key, label }. Problems it cannot read are left out. */
  function items(problems, template) {
    var out = [];
    (Array.isArray(problems) ? problems : []).forEach(function (p) {
      var q = one(p, template);
      if (!q || !q.prompt || q.answer === '' || q.answer === 'undefined') return;
      out.push({ prompt: q.prompt, answer: q.answer, unit: template && template.label ? template.label : '', tags: ['math', template && template.key ? template.key : 'drill'] });
    });
    return out;
  }

  root.MathDrillBank = { items: items, one: one, stripBlank: stripBlank };
})(typeof window !== 'undefined' ? window : globalThis);
