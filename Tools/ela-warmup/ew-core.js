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
  var KEEP_DAYS = 40;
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
  function schoolDays(first, n, isSchool, span) {
    var test = schoolTest(isSchool), out = [first], d = first;
    for (var i = 0; i < (span || 800) && out.length < n; i++) {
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

  /* ---------- the stored days: one record per date AND grade ----------
     ewd_day_v1 = { days: { 'YYYY-MM-DD|grade': { deg, ms, fll, ccp } } }. A record made before the grade was in the key
     ('YYYY-MM-DD' with a `grade` field) is read as the grade it says. */
  function dkey(date, grade) { return date + '|' + (grade || ''); }
  function splitKey(k) { var i = k.indexOf('|'); return i < 0 ? { date: k, grade: null } : { date: k.slice(0, i), grade: k.slice(i + 1) }; }
  function cleanDays(raw) {
    var days = {};
    var src = raw && typeof raw === 'object' && raw.days && typeof raw.days === 'object' ? raw.days : {};
    Object.keys(src).forEach(function (k) {
      var rec = src[k], p = splitKey(k);
      if (!isIso(p.date) || !rec || typeof rec !== 'object') return;
      var grade = p.grade === null ? (typeof rec.grade === 'string' ? rec.grade : '') : p.grade;
      var o = {}, any = false;
      KEYS.forEach(function (key) { if (typeof rec[key] === 'string' && rec[key]) { o[key] = rec[key]; any = true; } });
      if (!any) return;
      var kk = dkey(p.date, grade);
      if (!days[kk] || p.grade !== null) days[kk] = o;
    });
    return { days: days };
  }
  /* The newest MAX_RECORDS records, and never one in `keep` (the dates being written now). */
  var MAX_RECORDS = 40;
  function pruneDays(days, keep) {
    var all = Object.keys(days).sort(function (x, y) { return splitKey(x).date < splitKey(y).date ? -1 : splitKey(x).date > splitKey(y).date ? 1 : x < y ? -1 : 1; });
    var out = {};
    var must = {};
    (keep || []).forEach(function (k) { must[k] = true; });
    var room = MAX_RECORDS - Object.keys(must).filter(function (k) { return days[k]; }).length;
    all.slice().reverse().forEach(function (k) {
      if (must[k]) { out[k] = days[k]; return; }
      if (room > 0) { out[k] = days[k]; room--; }
    });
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

  /* The most recent earlier record of this grade for this tool, which a new cycle must not open with. */
  function lastBefore(days, date, key, grade) {
    var best = null;
    Object.keys(days).forEach(function (k) {
      var p = splitKey(k);
      if (p.grade !== (grade || '') || p.date >= date || !days[k][key]) return;
      if (!best || p.date > best.date) best = { date: p.date, id: days[k][key] };
    });
    return best;
  }

  /* The school days to deal so that `date` comes out the same whether or not the days before it were opened:
     the school days after the last dealt day of this grade, up to and including `date`; when none was dealt, or more
     than DEAL_MAX school days lie between, `date` alone (start afresh). */
  var DEAL_MAX = 10;
  function dealDates(days, date, grade, isSchool) {
    var test = schoolTest(isSchool), last = null;
    Object.keys(days).forEach(function (k) {
      var p = splitKey(k);
      if (p.grade === (grade || '') && p.date < date && (!last || p.date > last)) last = p.date;
    });
    if (!last) return [date];
    var between = [], d = last;
    for (var i = 0; i < 800; i++) {
      d = addDays(d, 1);
      if (d >= date) break;
      if (test(d)) { between.push(d); if (between.length > DEAL_MAX) return [date]; }
    }
    return between.concat([date]);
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

  /* One tool through `dates` in order: a stored pick that is still in the pool stands, any other day is drawn from what
     is unseen at that point. Returns the pick of each date, whether it was drawn, and the seen record after the last. */
  function sequence(ctx, days, k, dates) {
    var pl = ctx.pools[k], rule = rules[k], s = ctx.seen[k];
    var st = lastBefore(days, dates[0], k, ctx.grade);
    var out = { picks: [], drawn: [], restarted: [], seen: s, any: false };
    dates.forEach(function (date) {
      var rec = days[dkey(date, ctx.grade)], id = rec && rec[k];
      if (id && pl.indexOf(id) !== -1) st = { date: date, id: id };
      var res = rule.forDate(pl, s, date, rngFor(date, k), st, { list: listName(ctx.grade) });
      out.picks.push(res.id); out.drawn.push(res.picked); out.restarted.push(res.restarted);
      if (res.picked) { s = res.seen; out.any = true; }
      st = res.state;
    });
    out.seen = s;
    return out;
  }

  /* resolve(env) -> { date, picks: { key: id }, saved, drawn, restarted: [key], keys, pools }
       env = { items | banks, store, date, grade, isSchool? }
     Reads the records, deals every school day since the last dealt one (so a day nobody opened is still used, exactly as
     the week print forecast it), and writes the day records first and each seen record after them. A write that fails
     leaves everything stored as it was, says `saved: false`, and the same four come back from the seeded draw. A pick
     stored but missing from its tool's seen record (an earlier refused write) is marked again. */
  function resolve(env) {
    var ctx = context(env), date = env.date;
    var days = cleanDays(env.store.get(DAY_KEY)).days;
    var dates = dealDates(days, date, ctx.grade, env.isSchool);
    var picks = {}, seenOut = {}, restarted = [], recs = {}, changed = false;
    ctx.keys.forEach(function (k) {
      if (!ctx.pools[k].length) return;
      var q = sequence(ctx, days, k, dates);
      picks[k] = q.picks[q.picks.length - 1];
      dates.forEach(function (d, i) {
        var rec = days[dkey(d, ctx.grade)];
        if (!rec || rec[k] !== q.picks[i]) { recs[d] = recs[d] || {}; recs[d][k] = q.picks[i]; changed = true; }
      });
      if (q.any) { seenOut[k] = q.seen; if (q.restarted[q.restarted.length - 1]) restarted.push(k); }
      else if (q.seen && rules[k].clean(q.seen).ids.indexOf(picks[k]) === -1) seenOut[k] = rules[k].mark(q.seen, picks[k]);
      else if (!q.seen) seenOut[k] = rules[k].mark(null, picks[k]);
    });
    var saved = true;
    var write = changed || Object.keys(seenOut).length > 0;
    if (changed) {
      var merged = {}, keep = [];
      Object.keys(days).forEach(function (kk) { merged[kk] = days[kk]; });
      Object.keys(recs).forEach(function (d) {
        var kk = dkey(d, ctx.grade);
        merged[kk] = Object.assign({}, days[kk] || {}, recs[d]);
        keep.push(kk);
      });
      saved = !!env.store.set(DAY_KEY, { days: pruneDays(merged, keep) });
    }
    if (saved) {
      Object.keys(seenOut).forEach(function (k) {
        if (!env.store.set(SPECS[k].seenKey, seenOut[k])) saved = false;
      });
    }
    return { date: date, picks: picks, saved: saved, drawn: write, restarted: restarted, keys: ctx.keys, pools: ctx.pools };
  }

  /* forecast(env, dates) -> [{ date, picks: { key: id }, restarted: [key] }], one per date, nothing stored: the same
     deal resolve() makes, run ahead. It starts from the last dealt day, so it is what the board will show whether or not
     the days between are opened. The first date is the board's, taken from today's record when it holds one. */
  function forecast(env, dates) {
    var ctx = context(env), days = cleanDays(env.store.get(DAY_KEY)).days;
    var out = dates.map(function (date) { return { date: date, picks: {}, restarted: [] }; });
    if (!dates.length) return out;
    var prefix = dealDates(days, dates[0], ctx.grade, env.isSchool);
    var all = prefix.concat(dates.slice(1)), off = prefix.length - 1;
    ctx.keys.forEach(function (k) {
      if (!ctx.pools[k].length) return;
      var q = sequence(ctx, days, k, all);
      dates.forEach(function (d, i) {
        out[i].picks[k] = q.picks[off + i];
        if (q.restarted[off + i]) out[i].restarted.push(k);
      });
    });
    return out;
  }

  /* lineFor(env, iso, today, isSchool) -> { ok, text, note, date }: 107's "Edit: <sentence>" for the day `iso`, the
     055 pick that day's board shows or will show. Nothing is stored. A day before the board's day with no record has
     no pick (nothing was drawn for it); a day that is not a school day takes the next school day's. */
  function lineFor(env, iso, today, isSchool) {
    var all = env.items || items(env.banks);
    if (!all.deg || !all.deg.length) return { ok: false, note: 'The warm-up sentences are not available on this page.' };
    if (!isIso(iso)) return { ok: false, note: 'Choose a date first.' };
    var settings = cleanSettings(env.store.get(SETTINGS_KEY));
    var e2 = { items: { deg: all.deg }, store: env.store, grade: settings.grade, isSchool: isSchool };
    var board = boardDate(today, isSchool);
    var date = boardDate(iso, isSchool);
    var picks = null;
    if (date < board) {
      var ctx = context(e2), rec = cleanDays(env.store.get(DAY_KEY)).days[dkey(date, settings.grade)];
      if (rec && rec.deg && ctx.pools.deg.indexOf(rec.deg) !== -1) picks = rec;
      else return { ok: false, date: date, note: 'No warm-up was drawn for a day that has already passed.' };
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
    cleanDays: cleanDays, cleanSettings: cleanSettings, dkey: dkey, dealDates: dealDates, DEAL_MAX: DEAL_MAX,
    resolve: resolve, forecast: forecast, lineFor: lineFor
  };
})(typeof window !== 'undefined' ? window : globalThis);
