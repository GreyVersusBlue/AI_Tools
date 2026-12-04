/* Exit Ticket Generator — My Prompts tags, paste import and the reteach reminder.
   Pure functions, no DOM and no localStorage (G19, AI-142), beside
   etg-sequence.js and for the same reason: the parts that decide what a
   paste adds, which saved prompts a filter keeps and whether the Prompt &
   Display tab shows "Yesterday's reteach list" are tested in Node first.

   A My Prompts item is { id, text } and, only once used, `tags` (purpose
   tags from PURPOSES) and `fav: true`. A triage record may carry `savedOn`
   (the local date a status was last marked) and `dismissedOn` (the date
   the reminder was dismissed). Nothing here ever returns a student's name. */
(function (global) {
  'use strict';

  var PURPOSES = ['recall', 'reflection', 'prediction', 'self-assessment'];
  var PURPOSE_LABELS = {
    'recall': 'Recall',
    'reflection': 'Reflection',
    'prediction': 'Prediction',
    'self-assessment': 'Self-assessment'
  };
  var MAX_TEXT = 400;
  var MAX_BANK = 200;
  var DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var TAG_SUFFIX = /\s+#([a-z-]+)\s*$/i;

  function isPurpose(t) { return PURPOSES.indexOf(t) !== -1; }

  /** The item's purpose tags, known ones only, each once, in PURPOSES order. */
  function tagsOf(item) {
    var t = item && Array.isArray(item.tags) ? item.tags : [];
    return PURPOSES.filter(function (p) { return t.indexOf(p) !== -1; });
  }

  /** A copy of `item` with purpose `tag` switched on or off. `tags` is
   *  dropped when it empties, so an untagged item is stored as it was. */
  function toggleTag(item, tag) {
    var out = Object.assign({}, item);
    if (!isPurpose(tag)) return out;
    var tags = tagsOf(item);
    var i = tags.indexOf(tag);
    if (i === -1) tags.push(tag); else tags.splice(i, 1);
    tags = PURPOSES.filter(function (p) { return tags.indexOf(p) !== -1; });
    if (tags.length) out.tags = tags; else delete out.tags;
    return out;
  }

  /** A copy of `item` starred or not; `fav` is present only when true. */
  function toggleFav(item) {
    var out = Object.assign({}, item);
    if (out.fav === true) delete out.fav; else out.fav = true;
    return out;
  }

  /** Splits one pasted line into text and purpose tags. Any number of
   *  trailing `#recall`-style words that name a purpose are taken off;
   *  a `#` word that is not a purpose stays in the text. */
  function parseLine(line) {
    var text = String(line == null ? '' : line).trim();
    var tags = [];
    var m;
    while ((m = TAG_SUFFIX.exec(text)) && isPurpose(m[1].toLowerCase())) {
      var t = m[1].toLowerCase();
      if (tags.indexOf(t) === -1) tags.unshift(t);
      text = text.slice(0, m.index).trim();
    }
    var cut = text.length > MAX_TEXT;
    if (cut) text = text.slice(0, MAX_TEXT).trim();
    return { text: text, tags: PURPOSES.filter(function (p) { return tags.indexOf(p) !== -1; }), cut: cut };
  }

  /** What a paste would add to `bank`. One prompt per line; blank lines
   *  are not counted; a line whose text (lower-cased, trimmed) is already
   *  in the bank or earlier in the paste is skipped; past MAX_BANK the
   *  rest are left out. Returns { items, skipped, overCap, trimmed } where
   *  `items` are new { text, tags? } records for the caller to give ids. */
  function planPaste(bank, pasted, opts) {
    var max = (opts && opts.max) || MAX_BANK;
    var have = {};
    (bank || []).forEach(function (p) { have[String(p && p.text || '').trim().toLowerCase()] = true; });
    var room = Math.max(0, max - (bank || []).length);
    var items = [], skipped = 0, overCap = 0, trimmed = 0;
    String(pasted == null ? '' : pasted).split(/\r\n|\r|\n/).forEach(function (raw) {
      if (!raw.trim()) return;
      var parsed = parseLine(raw);
      if (!parsed.text) return;
      var k = parsed.text.toLowerCase();
      if (have[k]) { skipped++; return; }
      if (items.length >= room) { overCap++; return; }
      have[k] = true;
      if (parsed.cut) trimmed++;
      var rec = { text: parsed.text };
      if (parsed.tags.length) rec.tags = parsed.tags;
      items.push(rec);
    });
    return { items: items, skipped: skipped, overCap: overCap, trimmed: trimmed };
  }

  /** The sentence the page shows after a paste. */
  function pasteMessage(plan) {
    var n = plan.items.length;
    var msg = n ? 'Added ' + n + ' prompt' + (n === 1 ? '' : 's') : 'Added nothing';
    if (plan.skipped) msg += ', skipped ' + plan.skipped + ' already listed';
    msg += '.';
    if (plan.overCap) msg += ' ' + plan.overCap + (n ? ' more' : '') + ' did not fit: My Prompts holds ' + MAX_BANK + ' at most.';
    if (plan.trimmed) msg += ' ' + plan.trimmed + ' long prompt' + (plan.trimmed === 1 ? ' was' : 's were') + ' cut to ' + MAX_TEXT + ' characters.';
    return msg;
  }

  /** Whether a My Prompts item passes the picker's filters.
   *  `filters` is { purpose: '' | a purpose, favOnly: boolean }. */
  function passes(item, filters) {
    var f = filters || {};
    if (f.purpose && tagsOf(item).indexOf(f.purpose) === -1) return false;
    if (f.favOnly && item.fav !== true) return false;
    return true;
  }

  function parseDate(s) {
    var m = DATE_RE.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function dateStr(d) {
    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function isDateStr(s) { return !!parseDate(s); }

  /** The reminder for the Prompt & Display tab, or null. Shown when the
   *  triage was last marked on an earlier day than `today`, at least one
   *  student is marked reteach, and it was not dismissed today. Carries a
   *  count and a date, never a name. */
  function reminder(triage, today) {
    if (!triage || !isDateStr(triage.savedOn) || !isDateStr(today)) return null;
    if (!(triage.savedOn < today)) return null;
    if (triage.dismissedOn === today) return null;
    var count = (Array.isArray(triage.students) ? triage.students : []).filter(function (s) {
      return s && s.status === 'reteach';
    }).length;
    if (!count) return null;
    var d = parseDate(today);
    d.setDate(d.getDate() - 1);
    return { count: count, savedOn: triage.savedOn, yesterday: triage.savedOn === dateStr(d) };
  }

  /** "Yesterday's reteach list: 5 students", or with the day named when
   *  the list is older than yesterday. */
  function reminderText(r, locale) {
    var who = r.count + ' student' + (r.count === 1 ? '' : 's');
    if (r.yesterday) return 'Yesterday’s reteach list: ' + who;
    var day = parseDate(r.savedOn).toLocaleDateString(locale, { weekday: 'long', month: 'short', day: 'numeric' });
    return 'Reteach list from ' + day + ': ' + who;
  }

  global.EtgBank = {
    PURPOSES: PURPOSES,
    PURPOSE_LABELS: PURPOSE_LABELS,
    MAX_TEXT: MAX_TEXT,
    MAX_BANK: MAX_BANK,
    isPurpose: isPurpose,
    tagsOf: tagsOf,
    toggleTag: toggleTag,
    toggleFav: toggleFav,
    parseLine: parseLine,
    planPaste: planPaste,
    pasteMessage: pasteMessage,
    passes: passes,
    isDateStr: isDateStr,
    reminder: reminder,
    reminderText: reminderText
  };
})(typeof window !== 'undefined' ? window : globalThis);
