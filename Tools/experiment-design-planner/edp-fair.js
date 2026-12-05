/* edp-fair.js — 059's fair-test checklist, pure (improvement list S24).

     EdpFair.sameVariable(iv, dv)   true when the two variables name the same thing: the same words in
                                    any order once case, punctuation, a plural -s and little words
                                    ("the", "of", "a", ...) are set aside, or every word of one inside
                                    the other ("water temperature" / "temperature of the water";
                                    "temperature" / "water temperature"). Either one blank: false.
     EdpFair.rules(plan)            [{ id, label, auto }] — the six rows, each `auto` worked out from
                                    the plan (true / false), except `safety`, which is the teacher's
                                    and is false until ticked.
     EdpFair.checklist(plan)        the same rows with `checked` (an override in plan.fairOverrides
                                    wins over `auto`) and `overridden`.
     EdpFair.setOverride(plan, id, checked)
                                    writes the teacher's tick into plan.fairOverrides only when it
                                    differs from `auto`, deletes it when it agrees, and deletes
                                    fairOverrides itself when it is empty, so a plan nobody ticked
                                    stores no field.
     EdpFair.trialsOf(plan)         the plan's trials as a whole number 1-10, or null when not typed.
     EdpFair.MIN_TRIALS, MIN_STEPS  3 and 3.

   A plan is 059's record: { varIndependent, varDependent, controlled:[{text}], materials:[{text}],
   procedure:[{text}], trials?, measure?, fairOverrides? }. Nothing here touches storage or the DOM. */
(function (root) {
  'use strict';

  var MIN_TRIALS = 3;
  var MIN_STEPS = 3;
  var SMALL = { the: 1, a: 1, an: 1, of: 1, in: 1, on: 1, for: 1, to: 1, at: 1, by: 1, and: 1, with: 1, how: 1, much: 1, many: 1, it: 1, its: 1 };

  function words(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
      .filter(function (w) { return w && !SMALL[w]; })
      .map(function (w) { return w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; });
  }
  function inside(a, b) {
    return a.every(function (w) { return b.indexOf(w) >= 0; });
  }
  function sameVariable(iv, dv) {
    var a = String(iv == null ? '' : iv).trim().toLowerCase();
    var b = String(dv == null ? '' : dv).trim().toLowerCase();
    if (!a || !b) return false;
    if (a === b) return true;
    var wa = words(a), wb = words(b);
    if (!wa.length || !wb.length) return false;
    return inside(wa, wb) || inside(wb, wa);
  }

  function filled(list) {
    return (Array.isArray(list) ? list : []).filter(function (x) { return x && String(x.text == null ? '' : x.text).trim(); }).length;
  }
  function trialsOf(plan) {
    var t = plan && plan.trials;
    if (t === '' || t == null) return null;
    var n = Number(t);
    if (!isFinite(n) || Math.floor(n) !== n || n < 1 || n > 10) return null;
    return n;
  }
  function text(v) { return String(v == null ? '' : v).trim(); }

  function rules(plan) {
    plan = plan || {};
    var iv = text(plan.varIndependent), dv = text(plan.varDependent);
    var trials = trialsOf(plan);
    return [
      { id: 'one', label: 'One thing is changed on purpose (the independent variable), and it is different from what is measured (the dependent variable)',
        auto: !!(iv && dv && !sameVariable(iv, dv)) },
      { id: 'held', label: 'Everything else is held the same (at least one controlled variable)',
        auto: filled(plan.controlled) >= 1 },
      { id: 'measure', label: 'I measure the same way every time (the tool and the unit are written)',
        auto: !!text(plan.measure) },
      { id: 'repeat', label: 'I repeat it (at least ' + MIN_TRIALS + ' trials for each condition)',
        auto: trials != null && trials >= MIN_TRIALS },
      { id: 'materials', label: 'I have my materials and at least ' + MIN_STEPS + ' steps',
        auto: filled(plan.materials) >= 1 && filled(plan.procedure) >= MIN_STEPS },
      { id: 'safety', label: 'The plan was checked for safety (tick this yourself)',
        auto: false, manual: true }
    ];
  }

  function checklist(plan) {
    var ov = plan && plan.fairOverrides && typeof plan.fairOverrides === 'object' ? plan.fairOverrides : {};
    return rules(plan).map(function (r) {
      var has = Object.prototype.hasOwnProperty.call(ov, r.id) && typeof ov[r.id] === 'boolean';
      r.checked = has ? ov[r.id] : r.auto;
      r.overridden = has && ov[r.id] !== r.auto;
      return r;
    });
  }

  function setOverride(plan, id, checked) {
    var rule = rules(plan).filter(function (r) { return r.id === id; })[0];
    if (!rule) return plan;
    var ov = plan.fairOverrides && typeof plan.fairOverrides === 'object' ? plan.fairOverrides : {};
    if (!!checked === rule.auto) delete ov[id];
    else ov[id] = !!checked;
    if (Object.keys(ov).length) plan.fairOverrides = ov;
    else delete plan.fairOverrides;
    return plan;
  }

  root.EdpFair = { sameVariable: sameVariable, rules: rules, checklist: checklist, setOverride: setOverride,
    trialsOf: trialsOf, MIN_TRIALS: MIN_TRIALS, MIN_STEPS: MIN_STEPS };
})(typeof window !== 'undefined' ? window : globalThis);
