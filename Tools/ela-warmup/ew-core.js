/* ew-core.js: the rules of 162 ELA Warm-up of the Day (WE12 part B), pure and with no DOM and no clock of its own.
   Needs _shared/no-repeat.js and _shared/grade-bands.js, and whichever of the four banks the caller has loaded
   (DegBank 055, MsBank 132, FllBank 133, CcData 135): a bank that did not load is simply not in the day.
   107 Daily Agenda loads this file and DegBank only, for its "Fill Do Now" button; it stores nothing.

   WHAT THE DAY IS. Four items, one from each tool's built-in bank, picked by NoRepeat.forDate from the items that
   tool's seen record (deg_seen_v1, ms_seen_v1, fll_seen_v1, ccp_seen_v1) does not hold yet, so nothing comes back
   until its pool is used up, and what is shown here counts as seen in the tool, and the other way round. The
   teacher's own sentences and the ones the teacher hid in a tool are not drawn (the hidden lists are read); seen
   ids this page does not know (a teacher's own sentence) are kept when it writes.

   THE SAME DAY GIVES THE SAME FOUR. The picks of a day are written to `ewd_day_v1` = { days: { 'YYYY-MM-DD':
   { deg, ms, fll, ccp, grade } } } (the last 14 days), and read back before anything is drawn, so a reload, a
   second tab and the four tools being used in between all show the same four. What an item is drawn with is a
   seeded rng (the date and the tool's name), so even with nothing stored the same state gives the same four, and
   the week print is a forecast that is the same draw run ahead (NoRepeat.plan). A tool used in between changes what
   is unseen, so a later day of the forecast can change; today's four never do.

   THE BOARD'S DAY is today when it is a school day (032's calendar through SchoolDay when one is saved,
   Monday to Friday otherwise) and the next school day when it is not.

   store = { get(key) -> parsed JSON or null, set(key, value) -> true when it was stored }. */
(function (global) {
  'use strict';

  var N = global.NoRepeat;
  var GB = global.GradeBands;

  var KEYS = ['deg', 'ms', 'fll', 'ccp'];
  var SPECS = {
    deg: { key: 'deg', tool: '055', name: 'Edit the sentence', seenKey: 'deg_seen_v1', hiddenKey: 'deg_hidden_v1', profile: 'deg' },
    ms: { key: 'ms', tool: '132', name: 'Mentor sentence', seenKey: 'ms_seen_v1', hiddenKey: 'ms_hidden_v1', profile: 'ms' },
    fll: { key: 'fll', tool: '133', name: 'Name the device', seenKey: 'fll_seen_v1', hiddenKey: 'fll_hidden_v1', profile: 'deg' },
    ccp: { key: 'ccp', tool: '135', name: 'Find the clue', seenKey: 'ccp_seen_v1', hiddenKey: 'ccp_hidden_v1', profile: 'deg' }
  };
  var DAY_KEY = 'ewd_day_v1';
  var SETTINGS_KEY = 'ewd_settings_v1';
  var KEEP_DAYS = 14;
  var rules = { deg: N.bind('deg'), ms: N.bind('ms'), fll: N.bind('deg'), ccp: N.bind('deg') };

  /* ---------- the banks, as one shape ---------- */
  function listOf(v) { return Array.isArray(v) ? v : []; }
  /* { deg: [{ id, grade, sentence, fixed, category, why }], ms: [...], fll: [...], ccp: [...] } for the banks given. */
  function items(banks) {
    var out = {};
    banks = banks || {};
    if (banks.deg && banks.deg.ROWS) {
      out.deg = banks.deg.ROWS.map(function (r, i) {
        return { id: 'b' + i, grade: r[3], sentence: r[0], fixed: r[1], category: r[2], why: r[4] || '' };
      });
    }
    if (banks.ms && banks.ms.ROWS) {
      out.ms = banks.ms.ROWS.map(function (r) {
        return { id: r.id, grade: r.grade, sentence: r.sentence, craft: r.craft, why: r.why || '', notice: listOf(r.notice) };
      });
    }
    if (banks.fll && banks.fll.rows) {
      out.fll = banks.fll.rows().map(function (r) {
        return { id: r.id, grade: r.grade, sentence: r.sentence, device: r.device, why: r.why || '' };
      });
    }
    if (banks.ccp && banks.ccp.CLUES) {
      out.ccp = banks.ccp.CLUES.map(function (r) {
        return { id: r.id, grade: r.grade, sentence: r.sentence, target: r.target, meaning: r.meaning, clueType: r.clueType, clue: r.clue, why: r.why || '' };
      });
    }
    return out;
  }
  function keysOf(all) { return KEYS.filter(function (k) { return all[k] && all[k].length; }); }

  /* The ids a tool may be drawn from today: its built-in items for the grade, minus the ones the teacher hid. */
  function pool(all, key, grade, hidden) {
    var gone = {};
    listOf(hidden).forEach(function (id) { if (typeof id === 'string') gone[id] = true; });
    return listOf(all[key]).filter(function (it) {
      return gone[it.id] !== true && (!GB || GB.matches(it.grade, grade));
    }).map(function (it) { return it.id; });
  }
  function byId(all, key, id) {
    var list = listOf(all[key]);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- a seeded draw: the same state on the same date gives the same item ---------- */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rngFor(date, key) {
    var a = hash('ew1|' + date + '|' + key);
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- the days ---------- */
  function isIso(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function addDays(iso, n) {
    var d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function isWeekday(iso) {
    var dow = new Date(iso + 'T00:00:00Z').getUTCDay();
    return dow !== 0 && dow !== 6;
  }
  /* isSchool(iso) -> bool; with none, Monday to Friday. */
  function schoolTest(isSchool) { return typeof isSchool === 'function' ? isSchool : isWeekday; }
  /* The day the board shows: `today` when it is a school day, else the next school day within three weeks,
     else `today` (a summer, or a calendar with nothing ahead). */
  function boardDate(today, isSchool) {
    var test = schoolTest(isSchool);
    if (!isIso(today)) return today;
    if (test(today)) return today;
    for (var i = 1; i <= 21; i++) {
      var d = addDays(today, i);
      if (test(d)) return d;
    }
    return today;
  }
  /* `n` school days beginning on `first` (which is counted when it is one; the board's day always is). */
  function schoolDays(first, n, isSchool) {
    var test = schoolTest(isSchool), out = [first], d = first;
    for (var i = 0; i < 800 && out.length < n; i++) {
      d = addDays(d, 1);
      if (test(d)) out.push(d);
    }
    return out;
  }

  /* Every school day from `first` (counted) to `last`, at most 800. */
  function schoolDaysUntil(first, last, isSchool) {
    var test = schoolTest(isSchool), out = [first], d = first;
    for (var i = 0; i < 800 && addDays(d, 1) <= last; i++) {
      d = addDays(d, 1);
      if (test(d)) out.push(d);
    }
    return out;
  }

  /* The stored record of the days, cleaned: never throws, drops junk, keeps the last KEEP_DAYS. */
  function cleanDays(raw) {
    var days = {};
    var src = raw && typeof raw === 'object' && raw.days && typeof raw.days === 'object' ? raw.days : {};
    Object.keys(src).forEach(function (date) {
      var rec = src[date];
      if (!isIso(date) || !rec || typeof rec !== 'object') return;
      var o = {}, any = false;
      KEYS.forEach(function (k) { if (typeof rec[k] === 'string' && rec[k]) { o[k] = rec[k]; any = true; } });
      if (!any) return;
      o.grade = typeof rec.grade === 'string' ? rec.grade : '';
      days[date] = o;
    });
    return { days: days };
  }
  function pruneDays(days) {
    var keep = Object.keys(days).sort().slice(-KEEP_DAYS), out = {};
    keep.forEach(function (d) { out[d] = days[d]; });
    return out;
  }
  function cleanSettings(raw) {
    var o = raw && typeof raw === 'object' ? raw : {};
    return {
      grade: GB && GB.OPTIONS.some(function (x) { return x.value === o.grade; }) ? o.grade : '',
      layout: o.layout === 'one' ? 'one' : 'four'
    };
  }
  /* The name this grade filter counts its cycles under in a 'deg' profile list ('' is the whole bank). */
  function listName(grade) { return grade ? 'ew|' + grade : ''; }

  /* The most recent earlier day's pick, which a new cycle must not open with. */
  function lastBefore(days, date, key) {
    var ds = Object.keys(days).filter(function (d) { return d < date && days[d][key]; }).sort();
    return ds.length ? { date: ds[ds.length - 1], id: days[ds[ds.length - 1]][key] } : null;
  }

  /* What a tool's context is: its pool and seen record, read now. */
  function context(env) {
    var all = env.items || items(env.banks);
    var ctx = { all: all, keys: keysOf(all), store: env.store, grade: env.grade || '', pools: {}, seen: {} };
    ctx.keys.forEach(function (k) {
      ctx.pools[k] = pool(all, k, ctx.grade, env.store.get(SPECS[k].hiddenKey));
      ctx.seen[k] = env.store.get(SPECS[k].seenKey);
    });
    return ctx;
  }

  /* resolve(env) -> { date, picks: { key: id }, saved, wrote, restarted: [key] }
       env = { items | banks, store, date, grade }
     Reads today's record and each tool's seen record, draws what is missing (or no longer in the pool), and writes
     the day record first and each seen record after it: a write that fails leaves everything stored as it was, says
     `saved: false`, and the same four come back from the seeded draw when nothing was stored in between. */
  function resolve(env) {
    var ctx = context(env), date = env.date;
    var daysRaw = cleanDays(env.store.get(DAY_KEY));
    var rec = daysRaw.days[date] || {};
    var picks = {}, wroteSeen = {}, drawn = false, restarted = [];
    ctx.keys.forEach(function (k) {
      var pl = ctx.pools[k];
      if (!pl.length) return;
      var st = rec[k] ? { date: date, id: rec[k] } : lastBefore(daysRaw.days, date, k);
      var res = rules[k].forDate(pl, ctx.seen[k], date, rngFor(date, k), st, { list: listName(ctx.grade) });
      if (!res) return;
      picks[k] = res.id;
      if (res.picked) { drawn = true; wroteSeen[k] = res.seen; if (res.restarted) restarted.push(k); }
    });
    var saved = true;
    if (drawn) {
      var days = {};
      Object.keys(daysRaw.days).forEach(function (d) { days[d] = daysRaw.days[d]; });
      var next = {};
      KEYS.forEach(function (k) { if (picks[k]) next[k] = picks[k]; else if (rec[k]) next[k] = rec[k]; });
      next.grade = ctx.grade;
      days[date] = next;
      saved = !!env.store.set(DAY_KEY, { days: pruneDays(days) });
      if (saved) {
        Object.keys(wroteSeen).forEach(function (k) {
          if (!env.store.set(SPECS[k].seenKey, wroteSeen[k])) saved = false;
        });
      }
    }
    return { date: date, picks: picks, saved: saved, drawn: drawn, restarted: restarted, keys: ctx.keys, pools: ctx.pools };
  }

  /* forecast(env, dates) -> [{ date, picks: { key: id }, restarted: [key] }], one per date, nothing stored.
     The first date is the board's, taken from today's record when it holds one; each later date is the draw
     that would follow the one before it, with every tool's seen record as it is now. */
  function forecast(env, dates) {
    var ctx = context(env), daysRaw = cleanDays(env.store.get(DAY_KEY));
    var out = dates.map(function (date) { return { date: date, picks: {}, restarted: [] }; });
    ctx.keys.forEach(function (k) {
      var pl = ctx.pools[k];
      if (!pl.length || !dates.length) return;
      var rec = daysRaw.days[dates[0]] || {};
      var st = rec[k] ? { date: dates[0], id: rec[k] } : lastBefore(daysRaw.days, dates[0], k);
      var plan = rules[k].plan(pl, ctx.seen[k], dates, function (d) { return rngFor(d, k); }, st, { list: listName(ctx.grade) });
      plan.forEach(function (p, i) {
        out[i].picks[k] = p.id;
        if (p.restarted) out[i].restarted.push(k);
      });
    });
    return out;
  }

  /* lineFor(env, iso, today, isSchool) -> { ok, text, note, date }: 107's "Edit: <sentence>" for the day `iso`,
     the 055 pick that day's board shows or will show. Nothing is stored. A day before the board's day with no
     record has no pick (nothing was drawn for it); a day that is not a school day takes the next school day's. */
  function lineFor(env, iso, today, isSchool) {
    var all = env.items || items(env.banks);
    if (!all.deg || !all.deg.length) return { ok: false, note: 'The warm-up sentences are not available on this page.' };
    if (!isIso(iso)) return { ok: false, note: 'Choose a date first.' };
    var settings = cleanSettings(env.store.get(SETTINGS_KEY));
    var e2 = { items: { deg: all.deg }, store: env.store, grade: settings.grade };
    var board = boardDate(today, isSchool);
    var date = boardDate(iso, isSchool);
    var daysRaw = cleanDays(env.store.get(DAY_KEY));
    var picks = null;
    if (daysRaw.days[date] && daysRaw.days[date].deg && byId(all, 'deg', daysRaw.days[date].deg)) {
      picks = daysRaw.days[date];
    } else if (date < board) {
      return { ok: false, date: date, note: 'No warm-up was drawn for a day that has already passed.' };
    } else {
      var fc = forecast(e2, schoolDaysUntil(board, date, isSchool));
      var last = fc[fc.length - 1];
      picks = last && last.picks;
    }
    var it = picks && picks.deg ? byId(all, 'deg', picks.deg) : null;
    if (!it) return { ok: false, date: date, note: 'Nothing matches the grade the warm-up page is set to.' };
    return { ok: true, date: date, text: 'Edit: ' + it.sentence, id: it.id,
      note: date === iso ? '' : 'That day is not a school day, so this is the warm-up for ' + date + '.' };
  }

  global.EwCore = {
    KEYS: KEYS, SPECS: SPECS, DAY_KEY: DAY_KEY, SETTINGS_KEY: SETTINGS_KEY, KEEP_DAYS: KEEP_DAYS,
    items: items, pool: pool, byId: byId, rngFor: rngFor, listName: listName,
    boardDate: boardDate, schoolDays: schoolDays, schoolDaysUntil: schoolDaysUntil, addDays: addDays, isWeekday: isWeekday, isIso: isIso,
    cleanDays: cleanDays, cleanSettings: cleanSettings,
    resolve: resolve, forecast: forecast, lineFor: lineFor
  };
})(typeof window !== 'undefined' ? window : globalThis);
