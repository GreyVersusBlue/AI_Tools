/* today-plan.js — TodayPlan: "what is the plan for this day?", read from 107 Daily Agenda
   or, failing that, 119 Lesson Plan Week Grid (WG02; WG03 reuses it for 010 and 087).
   Pure: no DOM, no storage, no clock. The caller passes a reader and a date, and nothing is ever
   written, so this is safe to load anywhere.

   API (one function):

     TodayPlan.read(ctx, iso, { className }) -> plan | null

       ctx = { read(key), LessonWeek? }
         read(key)     returns the stored value for 'daily-agenda' / 'lesson-week-grid', either the
                       Store envelope { v, data } or the bare document; a missing or broken key is fine.
         LessonWeek    119's reader (Tools/lesson-plan-week-grid/lpw-core.js); omitted = globalThis.LessonWeek.
                       Without it the week-plan fallback is skipped.
       iso             'YYYY-MM-DD', a real date; anything else gives null.
       className       which class's row to take from the week plan ('' = the first). 107 holds one
                       plan per day, so 107 ignores it.

       plan = { source: 'agenda' | 'week', date, className, doNow, objective, standard, materials,
                homework, agenda: [{ t, min? }] }

     107 is tried first (the same caps as Tools/packet-builder/providers.js agendaDay). If 107 has nothing
     for that day, 119's dayCells(doc, iso) -> pickRow(cells, className), with the agenda made from the
     activities by activityItems(). A weekend, an empty day, a junk key or an unmatched class gives null.
     The agenda's "done" ticks are never returned by default: they belong to the board. WG03 (087's "Fill from
     Daily Agenda") opts in with read(ctx, iso, { className, ticks: true }): then a 107 item that is ticked carries
     done:true (an unticked item has no done field, a week-plan item never has one). The default call is unchanged.

   Text caps: Do Now / materials / homework 300, "I can" 200, standard 80, agenda item 140, eight items. */
(function (root) {
  'use strict';

  var CAP = { text: 300, obj: 200, std: 80, item: 140, items: 8, minutes: 240, cls: 60 };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function has(v) { return typeof v === 'string' && v.trim() !== ''; }
  function text(v, max) { return typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : ''; }
  function line(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  function isIso(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }
  function unwrap(raw) { return isObj(raw) && isObj(raw.data) ? raw.data : raw; }
  function safeRead(ctx, key) { try { return ctx.read(key); } catch (e) { return null; } }

  function finish(plan) {
    return plan.doNow || plan.objective || plan.materials || plan.homework || plan.agenda.length ? plan : null;
  }

  function fromAgenda(ctx, iso, ticks) {
    var doc = unwrap(safeRead(ctx, 'daily-agenda'));
    if (!isObj(doc) || !isObj(doc.days) || !Object.prototype.hasOwnProperty.call(doc.days, iso)) return null;
    var d = doc.days[iso];
    if (!isObj(d)) return null;
    var agenda = (Array.isArray(d.agenda) ? d.agenda : []).map(function (it) {
      if (typeof it === 'string') it = { t: it };
      if (!isObj(it)) return null;
      var t = line(it.t, CAP.item);
      if (!t) return null;
      var o = { t: t };
      if (typeof it.min === 'number' && isFinite(it.min) && Math.round(it.min) >= 1) o.min = Math.min(Math.round(it.min), CAP.minutes);
      if (ticks && it.done === true) o.done = true;
      return o;
    }).filter(Boolean).slice(0, CAP.items);
    return finish({
      source: 'agenda', date: iso,
      className: isObj(doc.defaults) ? line(doc.defaults.className, CAP.cls) : '',
      doNow: text(d.doNow, CAP.text), objective: line(d.objective, CAP.obj), standard: line(d.standard, CAP.std),
      materials: text(d.materials, CAP.text), homework: text(d.homework, CAP.text), agenda: agenda
    });
  }

  function fromWeek(ctx, iso, className) {
    var LW = ctx.LessonWeek || root.LessonWeek;
    if (!LW || typeof LW.dayCells !== 'function' || typeof LW.pickRow !== 'function') return null;
    var doc = unwrap(safeRead(ctx, 'lesson-week-grid'));
    if (!isObj(doc)) return null;
    var entry;
    try { entry = LW.pickRow(LW.dayCells(doc, iso), className || ''); } catch (e) { return null; }
    if (!entry || !isObj(entry.cell)) return null;
    var c = entry.cell;
    var agenda = typeof LW.activityItems === 'function' ? LW.activityItems(c.activities, CAP.items, CAP.item) : [];
    return finish({
      source: 'week', date: iso, className: line(entry.name, CAP.cls),
      doNow: text(c.doNow, CAP.text), objective: line(c.objective, CAP.obj), standard: line(c.standard, CAP.std),
      materials: text(c.materials, CAP.text), homework: text(c.homework, CAP.text),
      agenda: (agenda || []).map(function (it) { var o = { t: it.t }; if (it.min) o.min = it.min; return o; })
    });
  }

  function read(ctx, iso, opts) {
    if (!isObj(ctx) || typeof ctx.read !== 'function' || !isIso(iso)) return null;
    return fromAgenda(ctx, iso, !!(opts && opts.ticks === true)) || fromWeek(ctx, iso, opts && has(opts.className) ? opts.className : '');
  }

  root.TodayPlan = { read: read };
})(typeof globalThis !== 'undefined' ? globalThis : this);
