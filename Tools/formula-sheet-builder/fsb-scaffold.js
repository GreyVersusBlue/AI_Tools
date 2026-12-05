/* Formula Reference Sheet Builder — scaffolded sheet styles (M02).
   Pure: no DOM, no storage. The page decides what to draw; this file says
   which styles exist and what the left side of a typed formula is.

   A sheet prints in one of three styles:
     full  — the sheet as it always printed (the default, and what a sheet with
             no `scaffold` field is);
     part  — each formula's left side given, the rest a blank line to fill in;
     blank — the name and note only, and a blank line for the whole formula.

   leftSide(expression) is the text before the first "=" that is not inside
   {braces}, trimmed, so "\frac{a}{b} = \frac{c}{d}" gives "\frac{a}{b}" and a
   "=" inside a \frac's braces never splits it. It returns '' when there is no
   such "=", or nothing in front of it ("middle value", "x, x, x\sqrt{2}"): the
   sheet then prints the blank line alone. An escaped "\=" is not a split. */
(function (global) {
  'use strict';

  var STYLES = ['full', 'part', 'blank'];

  function isStyle(s) { return STYLES.indexOf(s) !== -1; }

  function leftSide(expression) {
    var s = String(expression == null ? '' : expression);
    var depth = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === '\\') { i++; continue; }          // "\{", "\=", "\frac": the next character is not structure
      if (c === '{') depth++;
      else if (c === '}') { if (depth > 0) depth--; }
      else if (c === '=' && depth === 0) return s.slice(0, i).trim();
    }
    return '';
  }

  global.FsbScaffold = { STYLES: STYLES, isStyle: isStyle, leftSide: leftSide };
})(typeof window !== 'undefined' ? window : globalThis);
