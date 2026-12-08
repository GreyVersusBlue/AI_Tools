/* crcg-run.js — the "Run it" projector view of the Civics Simulation Role
   Card Generator (050; improvement list H09 part 2, 2026-12-07).

   One screen for running the period from the front of the room: the agenda
   phase the class is on, its teacher cue, a countdown for that phase's time
   box, and a vote tally whose buttons are the ballot's own choices, with a
   running total and an Undo.

   What it keeps, and where. NOTHING here is stored. The tally is page
   memory, and closing the view clears it: a show of hands counted on the
   board is not a record of who voted how, and this view never knows a name.
   The phase and its clock stay in memory while the page is open, so closing
   the view by mistake does not lose the place; a different simulation, or a
   template loaded over this one, starts again at phase 1.

   It stands on the site's own pieces: `Countdown` (_shared/countdown.js) for
   the arithmetic, driven off a wall-clock end time so a throttled tab does
   not fall behind, and `Stage` (_shared/stage.js) for fullscreen, the
   fallback overlay and the keys. Text is set with textContent only.

   Exposed as window.CrcgRun:
     tally helpers (pure, no DOM): labels(ballot), create(labels), add(t, i),
       undo(t), clear(t), total(t), summary(t)
     mount(els, { getDoc, opener }) -> { open, close, isOpen }        */
(function () {
  'use strict';

  var FALLBACK = ['Aye', 'Nay', 'Abstain'];
  var MAX_CHOICES = 4;

  /* ---------- the tally (pure) ---------- */

  /** The tally buttons' labels: the ballot's choices as typed (blank ones
      skipped), at most four, or Aye / Nay / Abstain when it has none. */
  function labels(ballot) {
    var opts = (ballot && Array.isArray(ballot.options) ? ballot.options : [])
      .map(function (o) { return String(o == null ? '' : o).trim(); })
      .filter(Boolean);
    return (opts.length ? opts : FALLBACK).slice(0, MAX_CHOICES);
  }

  function create(names) {
    return { labels: names.slice(), counts: names.map(function () { return 0; }), log: [] };
  }

  function add(t, i) {
    if (i < 0 || i >= t.counts.length) return t;
    t.counts[i] += 1;
    t.log.push({ add: i });
    return t;
  }

  /** Takes back the last press: a vote, or a Clear. False when there is none. */
  function undo(t) {
    var last = t.log.pop();
    if (!last) return false;
    if (last.cleared) t.counts = last.cleared.slice();
    else t.counts[last.add] = Math.max(0, t.counts[last.add] - 1);
    return true;
  }

  function total(t) { return t.counts.reduce(function (a, n) { return a + n; }, 0); }

  /** Clear keeps what it cleared, so Undo can bring the count back. */
  function clear(t) {
    if (!total(t)) return t;
    t.log.push({ cleared: t.counts.slice() });
    t.counts = t.counts.map(function () { return 0; });
    return t;
  }

  /** The line under the buttons: the total only, since each button shows its
      own count (and says it in its accessible name). */
  function summary(t) {
    var n = total(t);
    return n + (n === 1 ? ' vote' : ' votes') + ' counted';
  }

  /* ---------- the view ---------- */

  function mount(els, opts) {
    var getDoc = opts.getDoc;
    var docSeen = null;   // the document the phase and clock belong to
    var phase = 0;
    var clock = null;
    var tally = null;
    var ticker = 0;
    var stage = null;

    function agenda() { var d = getDoc(); return d && Array.isArray(d.agenda) ? d.agenda : []; }

    function freshClock() {
      window.clearInterval(ticker);
      var p = agenda()[phase];
      clock = Countdown.create(p ? Math.max(0, p.minutes || 0) * 60000 : 0);
      els.stage.classList.remove('time-up');
    }

    function renderPhase() {
      var list = agenda();
      var d = getDoc() || {};
      els.sim.textContent = d.title || '';
      els.sim.hidden = !d.title;
      if (!list.length) {
        els.step.textContent = 'No agenda yet';
        els.phase.textContent = 'Add phases under Simulation kit, then run it again.';
        els.cue.textContent = '';
        els.cue.hidden = true;
      } else {
        var p = list[phase];
        els.step.textContent = 'Phase ' + (phase + 1) + ' of ' + list.length + (p.minutes ? ', ' + p.minutes + ' min' : '');
        els.phase.textContent = p.name || 'Phase ' + (phase + 1);
        els.cue.textContent = p.cue || '';
        els.cue.hidden = !p.cue;
      }
      els.backBtn.disabled = phase <= 0;
      els.nextBtn.disabled = phase >= list.length - 1;
      paintClock();
      fit();
    }

    function paintClock() {
      var list = agenda();
      var timed = list.length && clock.totalMs > 0;
      els.clockBox.hidden = !timed;
      els.startBtn.disabled = !timed;
      if (!timed) {
        els.state.textContent = list.length ? 'No time box on this phase.' : '';
        els.startBtn.textContent = 'Start timer';
        return;
      }
      var now = Date.now();
      var running = Countdown.isRunning(clock);
      var done = Countdown.isDone(clock);
      var left = Countdown.left(clock, now);
      els.clock.textContent = Countdown.format(left);
      var state = done ? 'Time is up for this phase.' : running ? 'Running' : (left < clock.totalMs ? 'Paused' : 'Space starts the timer');
      els.startBtn.textContent = running ? 'Pause timer' : 'Start timer';
      els.stage.classList.toggle('time-up', !!done);
      if (els.state.textContent !== state) els.state.textContent = state;
    }

    function renderTally() {
      els.tally.textContent = '';
      tally.labels.forEach(function (l, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'tally-btn';
        b.setAttribute('data-tally', String(i));
        b.setAttribute('aria-keyshortcuts', String(i + 1));
        var name = document.createElement('span');
        name.className = 'tally-name';
        name.textContent = l;
        var count = document.createElement('span');
        count.className = 'tally-count';
        count.textContent = String(tally.counts[i]);
        b.appendChild(name);
        b.appendChild(count);
        b.setAttribute('aria-label', l + ': ' + tally.counts[i] + '. Add one');
        els.tally.appendChild(b);
      });
      els.total.textContent = summary(tally);
      els.undoBtn.disabled = !tally.log.length;
      els.clearBtn.disabled = !total(tally);
    }

    function paintTally() {
      Array.prototype.forEach.call(els.tally.querySelectorAll('.tally-btn'), function (b, i) {
        b.querySelector('.tally-count').textContent = String(tally.counts[i]);
        b.setAttribute('aria-label', tally.labels[i] + ': ' + tally.counts[i] + '. Add one');
      });
      els.total.textContent = summary(tally);
      els.undoBtn.disabled = !tally.log.length;
      els.clearBtn.disabled = !total(tally);
    }

    /* Measured, not guessed: the large sizes come down until the whole view
       fits, and nothing goes under 24px (the CSS floors every size there). */
    function fit() {
      if (els.stage.hidden) return;
      var k = 1;
      els.stage.style.setProperty('--k', k);
      while (k > 0.3 && (els.main.scrollHeight > els.main.clientHeight + 1 || els.main.scrollWidth > els.main.clientWidth + 1)) {
        k = Math.round((k - 0.05) * 100) / 100;
        els.stage.style.setProperty('--k', k);
      }
    }

    function tick() {
      if (Countdown.expire(clock, Date.now())) window.clearInterval(ticker);
      paintClock();
    }

    function toggleClock() {
      if (els.startBtn.disabled) return;
      window.clearInterval(ticker);
      Countdown.toggle(clock, Date.now());
      if (Countdown.isRunning(clock)) ticker = window.setInterval(tick, 250);
      paintClock();
    }

    function go(dir) {
      var n = phase + dir;
      if (n < 0 || n >= agenda().length) return;
      phase = n;
      freshClock();
      renderPhase();
    }

    function vote(i) { add(tally, i); paintTally(); }
    function undoVote() { if (undo(tally)) paintTally(); }
    function clearVotes() { clear(tally); paintTally(); }

    function open() {
      var d = getDoc();
      if (d !== docSeen || phase >= agenda().length) {
        docSeen = d;
        phase = 0;
        freshClock();
      }
      tally = create(labels(d && d.ballot));
      els.stage.hidden = false;
      if (els.page) els.page.inert = true;
      renderTally();
      renderPhase();
      if (Countdown.isRunning(clock)) ticker = window.setInterval(tick, 250);
      (els.startBtn.disabled ? els.nextBtn : els.startBtn).focus();
      stage.enter();
    }

    /* Closing pauses the clock and forgets the tally. */
    function closed() {
      if (els.stage.hidden) return;
      if (clock) Countdown.pause(clock, Date.now());
      window.clearInterval(ticker);
      tally = null;
      els.tally.textContent = '';
      els.total.textContent = '';
      els.stage.hidden = true;
      if (els.page) els.page.inert = false;
      if (opts.opener) opts.opener.focus();
    }

    function close() { if (stage.isActive()) stage.exit(); else closed(); }

    /* A held key does one thing, not many. */
    function once(fn) { return function (e) { if (!e.repeat) fn(); }; }

    var keys = {
      ' ': once(toggleClock),
      ArrowRight: once(function () { go(1); }),
      ArrowLeft: once(function () { go(-1); }),
      u: once(undoVote),
      Backspace: once(undoVote),
      Escape: once(close)
    };
    for (var n = 1; n <= MAX_CHOICES; n++) {
      keys[String(n)] = (function (i) {
        return once(function () { if (tally && i < tally.counts.length) vote(i); });
      })(n - 1);
    }

    stage = Stage.mount(els.stage, {
      hotkeys: keys,
      hotkeysWhenActive: true,
      fullscreenKey: false,
      enabled: function () { return !els.stage.hidden; },
      onChange: function (active) { if (!active) closed(); else fit(); }
    });

    els.startBtn.addEventListener('click', toggleClock);
    els.nextBtn.addEventListener('click', function () { go(1); });
    els.backBtn.addEventListener('click', function () { go(-1); });
    els.undoBtn.addEventListener('click', undoVote);
    els.clearBtn.addEventListener('click', clearVotes);
    els.closeBtn.addEventListener('click', close);
    els.tally.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tally]');
      if (b) vote(parseInt(b.getAttribute('data-tally'), 10));
    });
    window.addEventListener('resize', fit);

    return { open: open, close: close, isOpen: function () { return !els.stage.hidden; } };
  }

  window.CrcgRun = {
    labels: labels, create: create, add: add, undo: undo, clear: clear,
    total: total, summary: summary, mount: mount
  };
})();
