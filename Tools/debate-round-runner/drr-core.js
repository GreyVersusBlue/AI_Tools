/* drr-core.js — the pure half of 158 Debate & Speech Round Runner (WE04). `window.DrrCore`.

   No DOM, no storage, no timers, no sound, and no clock of its own: every function that needs the time takes `now`
   (epoch ms), and every sum of time is _shared/countdown.js's (`Countdown`, loaded first). The page owns the tick, the
   painting and the saving; a suite drives this file in Node with a pinned clock.

   A ROUND is a plain object a page can JSON-save as it is:

     { v: 1, formatId, topic, names: { side: [name, ...] } | speakers: [name, ...],
       i,            which speech is current (0-based)
       speech,       Countdown state of the current speech
       prep,         { side: Countdown state } the prep banks, drawn down only while that side's prep runs
       warned,       the speech index whose "30 seconds left" has been announced (-1: none), so a reload never repeats it
       over,         the speech index whose time-up has been announced (-1: none)
       open }        whether the page had the run view up (so a reload can put it back)

   ONE CLOCK AT A TIME. A speech clock and a prep clock never run together: starting a prep pauses the speech (the speaker
   is not speaking while their team confers), and starting a speech stops any prep. Back and Next stop whatever is running
   and put the new speech on its full length; a prep bank keeps exactly what it has left, because a bank only ever loses
   time while its own prep is running, and it is a Countdown so it is never below zero.

   WARNING. warnMs(totalMs) is 30 s, or a third of a speech shorter than 90 s, so a 30-second block does not start in
   warning.

   NO WINNER, NO TALLY, NO STUDENT INPUT. Nothing here scores, counts a vote or records what a student said. */
(function (global) {
  'use strict';

  var CD = global.Countdown;
  var F = global.DrrFormats;

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function str(v, max) { return typeof v === 'string' ? v.trim().slice(0, max || 200) : ''; }
  function cleanList(v, n) {
    var out = [];
    (Array.isArray(v) ? v : []).forEach(function (x) { var s = str(x, 60); out.push(s); });
    while (out.length > n) out.pop();
    return out;
  }

  /* The setup a page holds before a round: { formatId, topic, names: {side: [..]}, speakers: [..], count }. A setup is
     cleaned here, so a saved or restored one cannot reach the round with a wrong shape. */
  function cleanSetup(raw) {
    var src = isObj(raw) ? raw : {};
    var fmt = F.byId(src.formatId) || F.byId(F.DEFAULT_ID);
    var s = { formatId: fmt.id, topic: str(src.topic, 300), names: {}, speakers: [], count: 3 };
    if (fmt.sides.length) {
      fmt.sides.forEach(function (side) {
        var list = isObj(src.names) ? src.names[side] : [];
        s.names[side] = cleanList(list, fmt.speakersPerSide);
        while (s.names[side].length < fmt.speakersPerSide) s.names[side].push('');
      });
    } else {
      s.speakers = cleanList(src.speakers, 40).filter(function (n) { return n; });
      var c = Math.floor(Number(src.count));
      s.count = c >= 1 && c <= 40 ? c : 3;
    }
    return s;
  }

  /* How many speakers a sideless round has: the names typed, or the count when none were. */
  function speakerCount(setup) {
    var named = (setup.speakers || []).filter(function (n) { return n; }).length;
    return named || Math.max(1, Math.min(40, Math.floor(Number(setup.count)) || 1));
  }
  function speakerName(setup, k) {
    var named = (setup.speakers || []).filter(function (n) { return n; });
    return named.length ? named[k] : '';
  }

  function sideName(fmt, setup, side, idx) {
    var list = (setup.names && setup.names[side]) || [];
    var name = list[idx] || '';
    var label = side + (fmt.speakersPerSide > 1 ? ' speaker ' + (idx + 1) : '');
    return { side: side, name: name, label: name ? name + ' (' + side + ')' : label, bare: name || label };
  }

  /* The round's speeches, resolved against a setup: one entry per timed block, in order.
       { index, kind, label, seconds, sides: [side...], speakers: [{side, name, label}], who, answers }
     `who` is the line the page shows as "Now speaking". */
  function speeches(formatId, setupIn) {
    var fmt = F.byId(formatId);
    if (!fmt) return [];
    var setup = cleanSetup(Object.assign({}, setupIn, { formatId: formatId }));
    var out = [];
    if (!fmt.sides.length) {
      var n = speakerCount(setup);
      for (var k = 0; k < n; k++) {
        var nm = speakerName(setup, k);
        fmt.perSpeaker.forEach(function (p) {
          var who = nm || 'Speaker ' + (k + 1);
          out.push({ kind: p.kind, label: p.label, seconds: p.seconds, sides: [],
            speakers: [{ side: '', name: nm, label: who, bare: who }], who: who, answers: '', turn: k });
        });
      }
    } else {
      fmt.speeches.forEach(function (sp) {
        var people = [], who, sides;
        if (sp.side === 'both' || sp.side === 'all') {
          sides = fmt.sides.slice();
          fmt.sides.forEach(function (side) {
            if (sp.speaker === undefined || sp.speaker === null) {
              for (var j = 0; j < fmt.speakersPerSide; j++) people.push(sideName(fmt, setup, side, j));
            } else people.push(sideName(fmt, setup, side, sp.speaker));
          });
          if (sp.side === 'all') who = 'Every corner';
          else if (sp.speaker === undefined || sp.speaker === null) who = 'All four speakers';
          else who = people.map(function (p) { return p.bare; }).join(' and ');
        } else {
          sides = [sp.side];
          people.push(sideName(fmt, setup, sp.side, sp.speaker || 0));
          who = people[0].label;
          if (sp.answers) who += ' asks, ' + sideName(fmt, setup, sp.answers, sp.speaker || 0).bare + ' answers';
        }
        out.push({ kind: sp.kind, label: sp.label, seconds: sp.seconds, sides: sides, speakers: people, who: who,
          answers: sp.answers || '', turn: 0 });
      });
    }
    out.forEach(function (s, i) { s.index = i; });
    return out;
  }

  function warnMs(totalMs) { return Math.min(30000, Math.floor(totalMs / 3)); }

  /* ---------- the round ---------- */

  function create(setupIn, now) {
    var setup = cleanSetup(setupIn);
    var fmt = F.byId(setup.formatId);
    var list = speeches(setup.formatId, setup);
    var round = {
      v: 1, formatId: fmt.id, topic: setup.topic,
      i: 0, speech: CD.create((list[0] ? list[0].seconds : 0) * 1000),
      prep: {}, warned: -1, over: -1, open: true
    };
    if (fmt.sides.length) {
      round.names = {};
      fmt.sides.forEach(function (side) { round.names[side] = setup.names[side].slice(); });
      if (fmt.prepSeconds > 0) fmt.sides.forEach(function (side) { round.prep[side] = CD.create(fmt.prepSeconds * 1000); });
    } else {
      round.speakers = setup.speakers.slice();
      round.count = setup.count;
    }
    void now;
    return round;
  }

  function setupOf(round) {
    return cleanSetup({ formatId: round.formatId, topic: round.topic, names: round.names, speakers: round.speakers, count: round.count });
  }
  function list(round) { return speeches(round.formatId, setupOf(round)); }
  function current(round) { return list(round)[round.i] || null; }
  function upNext(round) { return list(round)[round.i + 1] || null; }
  function isLast(round) { return round.i >= list(round).length - 1; }
  function hasPrep(round) { return Object.keys(round.prep).length > 0; }

  /* the one prep that is running, or '' */
  function prepRunning(round) {
    var run = '';
    Object.keys(round.prep).forEach(function (s) { if (CD.isRunning(round.prep[s])) run = s; });
    return run;
  }
  function prepLeftMs(round, side, now) { return round.prep[side] ? CD.left(round.prep[side], now) : 0; }
  function speechLeftMs(round, now) { return CD.left(round.speech, now); }
  function speechRunning(round) { return CD.isRunning(round.speech); }
  function speechDone(round) { return CD.isDone(round.speech); }
  function inWarning(round, now) {
    return CD.isRunning(round.speech) && CD.left(round.speech, now) <= warnMs(round.speech.totalMs);
  }

  function stopPrep(round, now) {
    var s = prepRunning(round);
    if (s) CD.pause(round.prep[s], now);
    return s;
  }

  /* Moves to speech `to` (clamped), stops whatever runs, and sets the clock to the new speech's full length. */
  function goTo(round, to, now) {
    var n = list(round).length;
    var t = Math.max(0, Math.min(n - 1, to));
    stopPrep(round, now);
    round.i = t;
    round.warned = -1; round.over = -1;   // a speech visited again warns again
    round.speech = CD.create((list(round)[t] ? list(round)[t].seconds : 0) * 1000);
    return round;
  }
  function next(round, now) { if (isLast(round)) return false; goTo(round, round.i + 1, now); return true; }
  function back(round, now) { if (round.i <= 0) return false; goTo(round, round.i - 1, now); return true; }

  /* Starts or resumes the speech, stopping any prep first. A finished speech starts again from its full length. */
  function startSpeech(round, now) {
    stopPrep(round, now);
    if (CD.isDone(round.speech)) { round.warned = -1; round.over = -1; }
    CD.start(round.speech, now);
    return round;
  }
  function pauseSpeech(round, now) { CD.pause(round.speech, now); return round; }
  function toggleSpeech(round, now) { if (CD.isRunning(round.speech)) pauseSpeech(round, now); else startSpeech(round, now); return round; }
  function resetSpeech(round, now) { stopPrep(round, now); CD.reset(round.speech); round.warned = -1; round.over = -1; return round; }

  /* A side starts drawing from its bank. False when the format has no bank, the side has none left, or the side is not
     in the round. A running speech is paused (not reset); another side's prep is stopped. */
  function startPrep(round, side, now) {
    var bank = round.prep[side];
    if (!bank || CD.left(bank, now) <= 0) return false;
    stopPrep(round, now);
    CD.pause(round.speech, now);
    CD.start(bank, now);
    return true;
  }
  function togglePrep(round, side, now) {
    if (prepRunning(round) === side) { stopPrep(round, now); return false; }
    return startPrep(round, side, now);
  }

  /* One tick at `now`: ends whatever ran out and returns what the page should announce, once each:
       { type: 'warn' }, { type: 'over' } (the speech), { type: 'prepEnd', side }. */
  function tick(round, now) {
    var ev = [];
    if (CD.isRunning(round.speech)) {
      var left = CD.left(round.speech, now);
      if (left > 0 && left <= warnMs(round.speech.totalMs) && round.warned !== round.i) { round.warned = round.i; ev.push({ type: 'warn' }); }
      if (CD.expire(round.speech, now)) {
        round.over = round.i;
        if (round.warned !== round.i) round.warned = round.i;
        ev.push({ type: 'over' });
      }
    }
    var s = prepRunning(round);
    if (s && CD.expire(round.prep[s], now)) ev.push({ type: 'prepEnd', side: s });
    return ev;
  }

  /* ---------- saving ---------- */

  function serialize(round) { return JSON.parse(JSON.stringify(round)); }

  /* A saved round, cleaned: null for a shape that is not a round. A clock that ran out while the page was closed comes back
     finished and announces nothing (Countdown.restore's rule), so a reload never rings late. At most one clock runs. */
  function restore(saved, now) {
    if (!isObj(saved) || saved.v !== 1 || !F.byId(saved.formatId)) return null;
    var setup = cleanSetup({ formatId: saved.formatId, topic: saved.topic, names: saved.names, speakers: saved.speakers, count: saved.count });
    var fmt = F.byId(setup.formatId);
    var round = create(setup, now);
    var n = list(round).length;
    var i = Math.floor(Number(saved.i));
    round.i = i >= 0 && i < n ? i : 0;
    var sp = CD.restore(saved.speech, now);
    var seconds = (list(round)[round.i] || { seconds: 0 }).seconds * 1000;
    // a saved clock must belong to this speech: a different total means the format changed under it, so start it fresh
    round.speech = sp.c.totalMs === seconds ? sp.c : CD.create(seconds);
    if (fmt.prepSeconds > 0 && isObj(saved.prep)) {
      fmt.sides.forEach(function (side) {
        if (!saved.prep[side]) return;
        var p = CD.restore(saved.prep[side], now);
        if (p.c.totalMs === fmt.prepSeconds * 1000) round.prep[side] = p.c;
      });
    }
    // never two clocks at once: a running prep wins and the speech is held at what it had
    if (prepRunning(round) && CD.isRunning(round.speech)) CD.pause(round.speech, now);
    round.warned = Math.floor(Number(saved.warned)) >= -1 ? Math.floor(Number(saved.warned)) : -1;
    round.over = Math.floor(Number(saved.over)) >= -1 ? Math.floor(Number(saved.over)) : -1;
    round.open = saved.open !== false;
    return round;
  }

  /* The text of a speech's time, "3:00". */
  function fmtTime(ms) { return CD.format(ms); }
  function say(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    var m = Math.floor(s / 60), r = s % 60;
    if (m && r) return m + ' minute' + (m === 1 ? '' : 's') + ' ' + r + ' seconds';
    if (m) return m + ' minute' + (m === 1 ? '' : 's');
    return r + ' seconds';
  }

  /* Total seconds each side speaks (a crossfire counts for neither): the suite holds the two sides of a format level. */
  function speakingSeconds(formatId) {
    var fmt = F.byId(formatId), out = {};
    if (!fmt || !fmt.sides.length) return out;
    fmt.sides.forEach(function (s) { out[s] = 0; });
    fmt.speeches.forEach(function (sp) { if (sp.kind === 'speech' && out[sp.side] !== undefined) out[sp.side] += sp.seconds; });
    return out;
  }

  global.DrrCore = {
    cleanSetup: cleanSetup, speeches: speeches, warnMs: warnMs, speakingSeconds: speakingSeconds,
    create: create, setupOf: setupOf, list: list, current: current, upNext: upNext, isLast: isLast, hasPrep: hasPrep,
    prepRunning: prepRunning, prepLeftMs: prepLeftMs, speechLeftMs: speechLeftMs, speechRunning: speechRunning,
    speechDone: speechDone, inWarning: inWarning,
    next: next, back: back, goTo: goTo, startSpeech: startSpeech, pauseSpeech: pauseSpeech, toggleSpeech: toggleSpeech,
    resetSpeech: resetSpeech, startPrep: startPrep, stopPrep: stopPrep, togglePrep: togglePrep, tick: tick,
    serialize: serialize, restore: restore, fmtTime: fmtTime, say: say
  };
})(typeof window !== 'undefined' ? window : globalThis);
