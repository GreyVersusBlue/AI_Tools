/* pp-core.js — the rules of 155 Concert & Performance Program Builder (wishlist WG28, AI-454). `window.PpCore` (globalThis in Node).
   Pure: no DOM, no storage, no clock, no network. Held by Tools/performance-program/test/core.test.mjs (npm run test:pp-core).

   THE DOCUMENT (the `performance-program` key, a Store envelope; this is its data):
     { v: 1, current: <event id>, events: { <id>: { title, kind: 'concert'|'play'|'art-show'|'assembly', date: 'YYYY-MM-DD'|'',
         time: 'HH:MM'|'', venue, director, firstNames: bool (print first names only),
         cover: { subtitle, note },
         items: [{ id, title, by, arr, group, performers: [name], soloists: [name], setChange, needs: { chairs, stands, mics } }],
         sections: [{ name, roster, members: [name] }],
         rehearsals: [{ date, time, place, note }], thanks } } }
   `firstNames` is the one field the spec's shape did not list: the program's "first names only" toggle belongs to the event.

   WHAT IS A PERFORMER. A section (Band, Choir, Cast, Crew) holds its members, ticked from a roster or typed for a guest. An item's
   `performers` and `soloists` are names too. The program lists the SECTIONS' members by section; a name that is on an item but in
   no section is a guest and is listed after them under "Guests".

   THE FOLDED PROGRAM. panels(event) cuts the content into half-page panels, a multiple of 4: panel 1 the cover, then the order of
   performance (as many panels as the items need), then the performers by section, then notes panels to fill the sheet, and the
   LAST panel (the back cover) the thanks. 4 panels is one letter-landscape sheet printed on both sides, 8 is two sheets nested,
   chosen by how much content there is. panelOrder(n) is ExportKit.booklet(n): for four panels the front of the sheet is 4|1 and
   the back 2|3, so a sheet turned on its short edge and folded reads cover, order, performers, thanks.
   The cut is by an estimate of lines (the *Cost functions): an item is never split across panels, a long section may be, and the
   page's own suite measures every panel on the real page, so a wrong estimate fails there, not on paper.

   EVERY MUTATOR RETURNS A NEW EVENT (or null when it refuses): nothing here edits what it was handed. */
(function (root) {
  'use strict';

  var VERSION = 1;
  var KINDS = ['concert', 'play', 'art-show', 'assembly'];
  var KIND_LABEL = { 'concert': 'Concert', 'play': 'Play', 'art-show': 'Art Show', 'assembly': 'Assembly' };
  var MAX_EVENTS = 30, MAX_ITEMS = 80, MAX_SECTIONS = 12, MAX_MEMBERS = 250, MAX_PERFORMERS = 250, MAX_REHEARSALS = 60;
  var MAX_TITLE = 80, MAX_LINE = 80, MAX_NAME = 80, MAX_NOTE = 400, MAX_THANKS = 800, MAX_NEED = 999;
  /* One unit is one line of body text. A panel holds CAPACITY of them under its heading (measured in the page's suite). */
  var CAPACITY = 29;
  var MAX_PANELS = 16;
  var TITLE_CHARS = 40, DETAIL_CHARS = 52, NAME_CHARS = 25;
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAY_MS = 86400000;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function str(v, max) {
    var s = v === null || v === undefined || typeof v === 'object' || typeof v === 'function' ? '' : String(v);
    s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ');
    return s.slice(0, max);
  }
  function oneLine(v, max) { return str(v, max * 2).replace(/\s+/g, ' ').trim().slice(0, max); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function nameKey(s) { return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function whole(v, max) { var n = Math.floor(Number(v)); return isFinite(n) && n > 0 ? Math.min(n, max) : 0; }

  /* ---- dates and times ---- */

  function validDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var ms = Date.parse(s + 'T00:00:00Z');
    return isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === s;
  }
  function validTime(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
  function dayNo(iso) { return Math.round(Date.parse(iso + 'T00:00:00Z') / DAY_MS); }
  function isoOf(no) { return new Date(no * DAY_MS).toISOString().slice(0, 10); }
  /** "4:15 PM" from "16:15"; '' for anything else. */
  function timeText(t) {
    if (!validTime(t)) return '';
    var h = Number(t.slice(0, 2)), m = t.slice(3);
    return (h % 12 === 0 ? 12 : h % 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM');
  }
  /** "Tuesday, March 2, 2027" ('Tue, Mar 2' when short is true); '' for a date that is not one. */
  function dateText(iso, short) {
    if (!validDate(iso)) return '';
    var d = new Date(Date.parse(iso + 'T00:00:00Z')), wd = DAYS[d.getUTCDay()], mo = MONTHS[d.getUTCMonth()];
    return short ? wd.slice(0, 3) + ', ' + mo.slice(0, 3) + ' ' + d.getUTCDate()
      : wd + ', ' + mo + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
  }

  /* ---- names ---- */

  /** What a program prints for a roster record: "Last, First" is turned round, a preferred name replaces the first name. */
  function programName(rec) {
    var name = oneLine(rec && typeof rec === 'object' ? rec.name : rec, MAX_NAME);
    var pref = oneLine(rec && typeof rec === 'object' ? rec.preferred : '', MAX_NAME);
    var m = /^([^,]+),\s*(.+)$/.exec(name);
    var first = '', last = '';
    if (m) { last = m[1].trim(); first = m[2].trim(); }
    else {
      var parts = name.split(' ');
      first = parts.shift() || '';
      last = parts.join(' ');
    }
    if (pref) first = pref;
    return oneLine((first + ' ' + last).trim(), MAX_NAME);
  }
  /** The first word of a name ("Avery Stone" is "Avery"); a name with no space is itself. */
  function firstOf(name) { return String(name || '').trim().split(/\s+/)[0] || ''; }
  /** A function from a printed name to the name to print: whole as typed, or first names only. Two people with the same first name
      among `names` keep their last initial ("Avery S."), so a program never prints two identical lines for two children. */
  function shortener(names, firstOnly) {
    if (!firstOnly) return function (n) { return n; };
    var count = {};
    (names || []).forEach(function (n) { var k = nameKey(firstOf(n)); count[k] = (count[k] || 0) + 1; });
    return function (n) {
      var f = firstOf(n), rest = String(n || '').trim().split(/\s+/).slice(1).join(' ');
      if (count[nameKey(f)] > 1 && rest) return f + ' ' + rest.charAt(0).toUpperCase() + '.';
      return f;
    };
  }
  function cleanNames(list, max) {
    var out = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(function (n) {
      var s = oneLine(n, MAX_NAME), k = nameKey(s);
      if (!s || seen[k] || out.length >= max) return;
      seen[k] = 1;
      out.push(s);
    });
    return out;
  }

  /* ---- the event ---- */

  function defaultEvent(patch) {
    var e = {
      title: 'Spring Concert', kind: 'concert', date: '', time: '', venue: '', director: '', firstNames: false,
      cover: { subtitle: '', note: '' }, items: [], sections: [], rehearsals: [], thanks: ''
    };
    return patch ? configure(e, patch) : e;
  }
  function cleanItem(i, id) {
    var n = isObj(i.needs) ? i.needs : {};
    return {
      id: id,
      title: oneLine(i.title, MAX_TITLE),
      by: oneLine(i.by, MAX_LINE), arr: oneLine(i.arr, MAX_LINE), group: oneLine(i.group, MAX_LINE),
      performers: cleanNames(i.performers, MAX_PERFORMERS), soloists: cleanNames(i.soloists, 20),
      setChange: oneLine(i.setChange, 200),
      needs: { chairs: whole(n.chairs, MAX_NEED), stands: whole(n.stands, MAX_NEED), mics: whole(n.mics, MAX_NEED) }
    };
  }
  function cleanSection(s) {
    return { name: oneLine(s.name, 40), roster: oneLine(s.roster, 60), members: cleanNames(s.members, MAX_MEMBERS) };
  }
  function cleanRehearsal(r) {
    return { date: validDate(r.date) ? r.date : '', time: validTime(r.time) ? r.time : '', place: oneLine(r.place, 60), note: oneLine(r.note, 200) };
  }
  /** A clean event from anything: junk gives the defaults, a good one is unchanged. */
  function normalizeEvent(raw) {
    var e = defaultEvent(), r = isObj(raw) ? raw : {};
    e.title = oneLine(r.title, MAX_TITLE) || e.title;
    e.kind = KINDS.indexOf(r.kind) !== -1 ? r.kind : 'concert';
    e.date = validDate(r.date) ? r.date : '';
    e.time = validTime(r.time) ? r.time : '';
    e.venue = oneLine(r.venue, 60);
    e.director = oneLine(r.director, 60);
    e.firstNames = r.firstNames === true;
    var c = isObj(r.cover) ? r.cover : {};
    e.cover = { subtitle: oneLine(c.subtitle, 100), note: str(c.note, MAX_NOTE).trim() };
    var raws = (Array.isArray(r.items) ? r.items : []).filter(isObj).slice(0, MAX_ITEMS), ids = {};
    var good = raws.map(function (it) {
      var id = typeof it.id === 'string' && /^[A-Za-z0-9_-]{1,12}$/.test(it.id) && !ids[it.id] ? it.id : null;
      if (id) ids[id] = 1;
      return id;
    });
    var next = 1;
    e.items = raws.map(function (it, i) {
      var id = good[i];
      if (!id) { while (ids['i' + next]) next++; id = 'i' + next; ids[id] = 1; }
      return cleanItem(it, id);
    });
    e.sections = (Array.isArray(r.sections) ? r.sections : []).filter(isObj).slice(0, MAX_SECTIONS).map(cleanSection);
    e.rehearsals = (Array.isArray(r.rehearsals) ? r.rehearsals : []).filter(isObj).slice(0, MAX_REHEARSALS).map(cleanRehearsal);
    e.thanks = str(r.thanks, MAX_THANKS).trim();
    return e;
  }
  /** The event's own settings changed. Only the fields given change; each is cleaned as normalize would. */
  function configure(event, patch) {
    var e = clone(event);
    if (!isObj(patch)) return e;
    if ('title' in patch) e.title = oneLine(patch.title, MAX_TITLE);
    if ('kind' in patch && KINDS.indexOf(patch.kind) !== -1) e.kind = patch.kind;
    if ('date' in patch) e.date = validDate(patch.date) ? patch.date : '';
    if ('time' in patch) e.time = validTime(patch.time) ? patch.time : '';
    if ('venue' in patch) e.venue = oneLine(patch.venue, 60);
    if ('director' in patch) e.director = oneLine(patch.director, 60);
    if ('firstNames' in patch) e.firstNames = patch.firstNames === true;
    if ('subtitle' in patch) e.cover.subtitle = oneLine(patch.subtitle, 100);
    if ('note' in patch) e.cover.note = str(patch.note, MAX_NOTE).trim();
    if ('thanks' in patch) e.thanks = str(patch.thanks, MAX_THANKS).trim();
    return e;
  }

  /* ---- items ---- */

  function indexOfItem(e, id) {
    for (var i = 0; i < e.items.length; i++) if (e.items[i].id === id) return i;
    return -1;
  }
  /** A new item at the end (or after `afterId`). Null when the program is full. */
  function addItem(event, patch) {
    if (event.items.length >= MAX_ITEMS) return null;
    var e = clone(event), k = 1;
    while (indexOfItem(e, 'i' + k) !== -1) k++;
    var item = cleanItem(isObj(patch) ? patch : {}, 'i' + k);
    e.items.push(item);
    return { event: e, id: item.id };
  }
  function updateItem(event, id, patch) {
    var i = indexOfItem(event, id);
    if (i === -1 || !isObj(patch)) return null;
    var e = clone(event), merged = clone(e.items[i]);
    Object.keys(patch).forEach(function (k) {
      if (k === 'id') return;
      if (k === 'needs' && isObj(patch.needs)) Object.keys(patch.needs).forEach(function (n) { merged.needs[n] = patch.needs[n]; });
      else merged[k] = patch[k];
    });
    e.items[i] = cleanItem(merged, id);
    return e;
  }
  function removeItem(event, id) {
    var i = indexOfItem(event, id);
    if (i === -1) return null;
    var e = clone(event);
    e.items.splice(i, 1);
    return e;
  }
  /** Move an item up (delta -1) or down (+1), or by any number of places; it stops at either end. Null for an item that is not there. */
  function moveItem(event, id, delta) {
    var i = indexOfItem(event, id);
    if (i === -1) return null;
    var e = clone(event), to = Math.max(0, Math.min(e.items.length - 1, i + (Math.round(Number(delta)) || 0)));
    var it = e.items.splice(i, 1)[0];
    e.items.splice(to, 0, it);
    return e;
  }

  /* ---- sections ---- */

  function addSection(event, name, roster, members) {
    if (event.sections.length >= MAX_SECTIONS) return null;
    var e = clone(event);
    e.sections.push(cleanSection({ name: name, roster: roster, members: members }));
    return e;
  }
  function updateSection(event, index, patch) {
    if (!(index >= 0 && index < event.sections.length) || !isObj(patch)) return null;
    var e = clone(event), merged = Object.assign({}, e.sections[index], patch);
    e.sections[index] = cleanSection(merged);
    return e;
  }
  function removeSection(event, index) {
    if (!(index >= 0 && index < event.sections.length)) return null;
    var e = clone(event);
    e.sections.splice(index, 1);
    return e;
  }
  /** Tick or untick one member of a section (by the name as printed). */
  function toggleMember(event, index, name, on) {
    if (!(index >= 0 && index < event.sections.length)) return null;
    var s = event.sections[index], k = nameKey(name), has = s.members.some(function (m) { return nameKey(m) === k; });
    if (on === undefined) on = !has;
    var members = on ? (has ? s.members : s.members.concat([name])) : s.members.filter(function (m) { return nameKey(m) !== k; });
    return updateSection(event, index, { members: members });
  }

  /** The program's performers by section: [{ name, members, guest? }]. A section with no members is left out; a name on an item that
      is in no section is listed last under "Guests" (soloists too). Order is the order typed or ticked. */
  function performersBySection(event) {
    var out = [], inSection = {};
    event.sections.forEach(function (s) {
      if (!s.members.length) return;
      s.members.forEach(function (m) { inSection[nameKey(m)] = 1; });
      out.push({ name: s.name || 'Performers', members: s.members.slice() });
    });
    var guests = [], seen = {};
    event.items.forEach(function (it) {
      it.performers.concat(it.soloists).forEach(function (n) {
        var k = nameKey(n);
        if (inSection[k] || seen[k]) return;
        seen[k] = 1;
        guests.push(n);
      });
    });
    if (guests.length) out.push({ name: 'Guests', members: guests, guest: true });
    return out;
  }
  /** Every name the program prints, once each (a soloist who is also a section member is one person, told apart by the name key). */
  function allNames(event) {
    var out = [], seen = {};
    function add(n) { var k = nameKey(n); if (!seen[k]) { seen[k] = 1; out.push(n); } }
    performersBySection(event).forEach(function (s) { s.members.forEach(add); });
    event.items.forEach(function (it) { it.soloists.forEach(add); });
    return out;
  }
  /** After names left the sections: take each of `names` off every piece's performers and soloists, unless the name is still a member of
      some section. A name typed on a piece by hand that never was in a section is not in `names`, so it stays.
      { event, dropped: <number of piece lines changed> }, or null when nothing changes. */
  function dropMissing(event, names) {
    var still = {};
    event.sections.forEach(function (s) { s.members.forEach(function (m) { still[nameKey(m)] = 1; }); });
    var gone = {}, any = false;
    (names || []).forEach(function (n) { var k = nameKey(n); if (!still[k]) { gone[k] = 1; any = true; } });
    if (!any) return null;
    var e = clone(event), dropped = 0;
    e.items.forEach(function (it) {
      ['performers', 'soloists'].forEach(function (f) {
        var keep = it[f].filter(function (n) { return !gone[nameKey(n)]; });
        if (keep.length !== it[f].length) { dropped += it[f].length - keep.length; it[f] = keep; }
      });
    });
    return dropped ? { event: e, dropped: dropped } : null;
  }

  /* ---- the folded program ---- */

  function lines(text, per) { return text ? Math.ceil(String(text).length / per) : 0; }
  /** The estimated height of one item on the order panel, in lines of body text. */
  function itemCost(item, shorten) {
    var detail = [item.by, item.arr ? 'arr. ' + item.arr : ''].filter(Boolean).join(', ');
    var solo = item.soloists.length ? 'Soloist: ' + item.soloists.map(shorten).join(', ') : '';
    return Math.max(1, lines(item.title, TITLE_CHARS)) * 1.15 + lines(detail, DETAIL_CHARS) + lines(item.group, DETAIL_CHARS) + lines(solo, DETAIL_CHARS) + 0.7;
  }
  /** The height of `members` set in two columns, filled down the left one first (the page's grid does exactly this), in lines of body
      text: row r holds member r and member r + rows, and a row is as tall as the longer of the two. */
  function columnsCost(members) {
    var rows = Math.ceil(members.length / 2), cost = 0;
    for (var r = 0; r < rows; r++) {
      var a = members[r].length, b = r + rows < members.length ? members[r + rows].length : 0;
      cost += Math.max(1, Math.ceil(Math.max(a, b) / NAME_CHARS));
    }
    return cost;
  }
  var HEAD_COST = 2;

  function packOrder(items, shorten, cap) {
    var panels = [], cur = [], used = 0;
    items.forEach(function (it, i) {
      var c = itemCost(it, shorten);
      if (cur.length && used + c > cap) { panels.push(cur); cur = []; used = 0; }
      cur.push({ n: i + 1, id: it.id, title: it.title, by: it.by, arr: it.arr, group: it.group, soloists: it.soloists.map(shorten) });
      used += c;
    });
    if (cur.length || !panels.length) panels.push(cur);
    return panels;
  }
  function packSections(secs, shorten, cap) {
    var panels = [], cur = [], used = 0;
    secs.forEach(function (s) {
      var members = s.members.map(shorten), first = true;
      while (members.length) {
        var room = cap - used - HEAD_COST;
        // the most members that fit in what is left, at least two so a heading is never alone
        var take = members.length;
        while (take > 0 && columnsCost(members.slice(0, take)) > room) take--;
        if (take < Math.min(2, members.length)) {
          if (cur.length) { panels.push(cur); cur = []; used = 0; continue; }
          take = Math.min(2, members.length);
        }
        var part = members.splice(0, take);
        cur.push({ name: s.name, members: part, cont: !first });
        used += HEAD_COST + columnsCost(part) + 0.6;
        first = false;
        if (members.length) { panels.push(cur); cur = []; used = 0; }
      }
    });
    if (cur.length) panels.push(cur);
    return panels;
  }

  /** The program cut into panels: { count, panels: [{ kind, ... }] }. count is 4, 8, 12 or 16 (never fewer than 4).
      opts: { firstNames (default the event's), capacity }. */
  function panels(event, opts) {
    opts = opts || {};
    var cap = opts.capacity > 0 ? opts.capacity : CAPACITY;
    var first = opts.firstNames === undefined ? event.firstNames : !!opts.firstNames;
    var shorten = shortener(allNames(event), first);
    var out = [{
      kind: 'cover', title: event.title, label: KIND_LABEL[event.kind] || 'Concert', subtitle: event.cover.subtitle, note: event.cover.note,
      date: dateText(event.date), time: timeText(event.time), venue: event.venue, director: event.director
    }];
    var order = packOrder(event.items, shorten, cap);
    order.forEach(function (rows, i) { out.push({ kind: 'order', page: i + 1, of: order.length, rows: rows }); });
    var secs = performersBySection(event);
    var perf = packSections(secs, shorten, cap);
    perf.forEach(function (sections, i) { out.push({ kind: 'performers', page: i + 1, of: perf.length, sections: sections }); });
    var need = Math.max(4, Math.ceil((out.length + 1) / 4) * 4);
    while (out.length < need - 1) out.push({ kind: 'notes' });
    out.push({ kind: 'thanks', text: event.thanks, director: event.director, title: event.title });
    return { count: out.length, panels: out, tooMany: out.length > MAX_PANELS };
  }

  /** The panel order of a saddle-stitched booklet of n panels: [{ front: [left, right], back: [left, right] }], panels counted from 1.
      Straight from ExportKit.booklet when the page has it. */
  function panelOrder(n) {
    var sheets;
    if (root.ExportKit && typeof root.ExportKit.booklet === 'function') sheets = root.ExportKit.booklet(n).sheets;
    else {
      var total = Math.ceil(n / 4), P = total * 4;
      sheets = [];
      for (var i = 0; i < total; i++) sheets.push({
        front: [{ page: P - 2 * i }, { page: 1 + 2 * i }], back: [{ page: 2 + 2 * i }, { page: P - 1 - 2 * i }]
      });
    }
    return sheets.map(function (s) {
      return { front: s.front.map(function (x) { return x.page; }), back: s.back.map(function (x) { return x.page; }) };
    });
  }
  /** The sheets to print, two sides each: [{ sheet, side: 'front'|'back', panels: [left, right] }] in the order they come off the printer. */
  function printSides(event, opts) {
    var p = panels(event, opts), order = panelOrder(p.count), out = [];
    order.forEach(function (s, i) {
      ['front', 'back'].forEach(function (side) {
        out.push({ sheet: i + 1, side: side, numbers: s[side], panels: s[side].map(function (n) { return n ? p.panels[n - 1] : null; }) });
      });
    });
    return out;
  }

  /* ---- the countdown ---- */

  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  /** How long to go. `todayIso` is the teacher's day (the page's clock, never read here). opts.isSchoolDay (iso) -> bool counts the school
      days in [today, event day): the days still to teach it in, today included, the day itself not. Rehearsals left are those dated
      today or later and no later than the event's day.
      { state: 'nodate'|'future'|'today'|'past', days, schoolDays (null without a calendar), rehearsalsLeft, next, nextDays, text } */
  function countdown(event, todayIso, opts) {
    opts = opts || {};
    var out = { state: 'nodate', days: null, schoolDays: null, rehearsalsLeft: 0, next: null, nextDays: null, text: '' };
    if (!validDate(todayIso)) return out;
    var today = dayNo(todayIso), hasDate = validDate(event.date), end = hasDate ? dayNo(event.date) : Infinity;
    var upcoming = event.rehearsals.filter(function (r) { return validDate(r.date) && dayNo(r.date) >= today && dayNo(r.date) <= end; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time < b.time ? -1 : a.time > b.time ? 1 : 0); });
    if (hasDate && end < today) { out.state = 'past'; out.days = end - today; out.text = 'This event has passed'; return out; }
    out.rehearsalsLeft = upcoming.length;
    if (upcoming.length) { out.next = clone(upcoming[0]); out.nextDays = dayNo(upcoming[0].date) - today; }
    if (!hasDate) { out.text = plural(upcoming.length, 'rehearsal') + ' left'; return out; }
    out.days = end - today;
    out.state = out.days === 0 ? 'today' : 'future';
    if (typeof opts.isSchoolDay === 'function') {
      var n = 0;
      for (var d = today; d < end; d++) if (opts.isSchoolDay(isoOf(d))) n++;
      out.schoolDays = n;
    }
    out.text = (out.days === 0 ? 'Today' : out.days === 1 ? 'Tomorrow' : out.days + ' days') + ', ' + plural(out.rehearsalsLeft, 'rehearsal') + ' left';
    return out;
  }
  /** The rehearsals in date order, each marked past (before `todayIso`) or not. */
  function rehearsalList(event, todayIso) {
    return event.rehearsals.filter(function (r) { return validDate(r.date); }).map(clone).sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
    }).map(function (r) {
      r.past = validDate(todayIso) && r.date < todayIso;
      r.when = dateText(r.date, true) + (r.time ? ', ' + timeText(r.time) : '');
      return r;
    });
  }

  /* ---- the stage list (for the crew, on paper) ---- */

  function needsText(n) {
    var bits = [];
    if (n.chairs) bits.push(plural(n.chairs, 'chair'));
    if (n.stands) bits.push(plural(n.stands, 'stand'));
    if (n.mics) bits.push(plural(n.mics, 'mic'));
    return bits.join(', ');
  }
  /** The running order for the crew: [{ n, id, title, on, setChange, needs, needsText }]. `on` is who is on: the group, how many, the
      soloists. Names only as the teacher typed them (this is a paper for the crew, never projected). */
  function stageList(event) {
    return event.items.map(function (it, i) {
      var on = [];
      if (it.group) on.push(it.group);
      if (it.performers.length) on.push(plural(it.performers.length, 'performer'));
      if (it.soloists.length) on.push('soloist' + (it.soloists.length === 1 ? ' ' : 's ') + it.soloists.join(', '));
      return { n: i + 1, id: it.id, title: it.title, on: on.join('; '), setChange: it.setChange, needs: clone(it.needs), needsText: needsText(it.needs) };
    });
  }
  /** What the crew needs at most at any one time, and over the whole night: { chairs, stands, mics } maximums. */
  function peakNeeds(event) {
    var p = { chairs: 0, stands: 0, mics: 0 };
    event.items.forEach(function (it) { ['chairs', 'stands', 'mics'].forEach(function (k) { if (it.needs[k] > p[k]) p[k] = it.needs[k]; }); });
    return p;
  }

  /* ---- Now / Next (item titles only) ---- */

  /** { now, next, n, of } for the item at `index`: titles only, no names. index -1 is "not started". */
  function nowNext(event, index) {
    var items = event.items, i = Math.max(-1, Math.min(items.length, Math.floor(Number(index)) || 0));
    return {
      index: i, of: items.length,
      now: i >= 0 && i < items.length ? items[i].title : '',
      next: i + 1 < items.length ? items[i + 1].title : '',
      done: i >= items.length && items.length > 0
    };
  }

  /* ---- the document ---- */

  function emptyDoc() { return { v: VERSION, current: '', events: {} }; }
  function normalize(raw) {
    var out = emptyDoc();
    if (!isObj(raw) || !isObj(raw.events)) return out;
    Object.keys(raw.events).slice(0, MAX_EVENTS).forEach(function (id) {
      if (!/^[A-Za-z0-9_-]{1,12}$/.test(id) || !isObj(raw.events[id])) return;
      out.events[id] = normalizeEvent(raw.events[id]);
    });
    var keys = Object.keys(out.events);
    out.current = typeof raw.current === 'string' && out.events[raw.current] ? raw.current : (keys[0] || '');
    return out;
  }
  function addEvent(doc, patch) {
    if (Object.keys(doc.events).length >= MAX_EVENTS) return null;
    var out = clone(doc), n = 1;
    while (out.events['e' + n]) n++;
    out.events['e' + n] = defaultEvent(patch);
    out.current = 'e' + n;
    return { doc: out, id: 'e' + n };
  }
  function removeEvent(doc, id) {
    if (!doc.events[id]) return null;
    var out = clone(doc);
    delete out.events[id];
    var keys = Object.keys(out.events);
    if (out.current === id) out.current = keys[0] || '';
    return out;
  }

  root.PpCore = {
    VERSION: VERSION, KINDS: KINDS, KIND_LABEL: KIND_LABEL, CAPACITY: CAPACITY, MAX_PANELS: MAX_PANELS,
    MAX_EVENTS: MAX_EVENTS, MAX_ITEMS: MAX_ITEMS, MAX_SECTIONS: MAX_SECTIONS, MAX_MEMBERS: MAX_MEMBERS, MAX_REHEARSALS: MAX_REHEARSALS,
    MAX_TITLE: MAX_TITLE, MAX_LINE: MAX_LINE, MAX_NAME: MAX_NAME, MAX_NOTE: MAX_NOTE, MAX_THANKS: MAX_THANKS,
    validDate: validDate, validTime: validTime, timeText: timeText, dateText: dateText, nameKey: nameKey,
    programName: programName, firstOf: firstOf, shortener: shortener,
    defaultEvent: defaultEvent, normalizeEvent: normalizeEvent, configure: configure,
    addItem: addItem, updateItem: updateItem, removeItem: removeItem, moveItem: moveItem,
    addSection: addSection, updateSection: updateSection, removeSection: removeSection, toggleMember: toggleMember,
    performersBySection: performersBySection, dropMissing: dropMissing, allNames: allNames, itemCost: itemCost, columnsCost: columnsCost,
    panels: panels, panelOrder: panelOrder, printSides: printSides,
    countdown: countdown, rehearsalList: rehearsalList, stageList: stageList, peakNeeds: peakNeeds, needsText: needsText, nowNext: nowNext,
    emptyDoc: emptyDoc, normalize: normalize, addEvent: addEvent, removeEvent: removeEvent
  };
})(typeof window !== 'undefined' ? window : globalThis);
