/* remote.js — "Phone remote" for any tool: a declared command pad, state the
   phone can read, a heartbeat, a fresh code by itself when the link drops, and
   the host-side pairing panel. `window.Remote`, a plain global script (G05,
   Path 8 P1, part 1). Load after _shared/webrtc-pair.js and
   _shared/remote-channel.js; the panel also needs qrcode.js and qr-draw.js.

   WHAT IT IS FOR. Three tools pair a board with a phone today (010, 087, 004),
   each with its own join page, its own dialog and its own messages, and none
   of them notices a dropped link. A tool that wants a phone remote now
   declares its commands and the state the phone shows, and gets the rest:

       var remote = Remote.host({
         title: 'Classroom Timer',
         commands: [ { id: 'start', label: 'Start', group: 'Timer' },
                     { id: 'add', label: 'Add minutes', arg: { kind: 'number', min: 1, max: 30 } },
                     { id: 'reset', label: 'Reset', confirm: 'Reset the timer?' } ],
         stateView: [ { key: 'left', label: 'Time left' } ],
         state: function () { return { left: '4:30' }; },
         onCommand: function (id, arg) { ... return true; }   // false = not done
       });
       Remote.mountPairing(document.getElementById('remoteBox'), remote);
       ... remote.push() whenever the state changed ...

   The phone opens Tools/remote/remote.html (the generic page), scans the code
   and sees the pad.

   RAW MODE (part 2): A TOOL THAT KEEPS ITS OWN PHONE PAGE. 010 and 004 have
   their own phone pages and their own messages, and keep both. They call
       var remote = Remote.host({ raw: true, label: 'timer', onMessage: fn });
   and get the heartbeat and the new code on a drop, nothing else: no hello, no
   declared commands, no state; every message that is not a ping or a pong goes
   to `onMessage` as it arrived, and `remote.send(msg)` sends the tool's own
   message (false when there is no open link). The board pings only once the
   phone has pinged it first (Remote.answerPings on the phone page, below): a
   phone page from before this never pings, so it is never sent a ping it would
   try to draw, and its link is watched by the channel's own close as before.
   087 still has its own wrapper (BACKLOG rank 9 moves it).

   A DROPPED LINK CANNOT COME BACK BY ITSELF. The pairing is manual (the codes
   travel by camera; there is no server), and a WebRTC connection's codes are
   single-use: once it drops, the old code is dead. So "reconnect" here means:
   the board sees the drop (the channel closed, or no reply to a heartbeat for
   `timeoutMs`), builds a NEW code by itself at once and shows it; the phone
   keeps its pad on screen, greys it out, says "Reconnecting…" and opens its
   scanner again. Someone still has to scan the new code and hand back the
   reply. Say so wherever this is offered; do not promise a silent reconnect.

   THE WIRE. A message is JSON text through RemoteChannel, every one with a
   `t` no tool's own vocabulary uses:
       host -> phone  { t:'hello', v:1, title, commands, stateView, state, step }
                      { t:'state', state, step }   { t:'ack', id, ok, step, stale? }
       phone -> host  { t:'cmd', id, arg?, step }
       both ways      { t:'ping' }  { t:'pong' }
   Input from the other device is untrusted, both ways. The host runs a command
   only if its `id` is one it declared and its `arg` fits the declaration
   (anything else is dropped and counted, never answered); the phone keeps only
   the fields it knows, of the types it expects, cut to length, and the page
   writes them with textContent. State values are strings, finite numbers,
   booleans or null; nothing else crosses.

   THE STEP (Devon, 2026-12-12: "the board enforces the step"). The board
   numbers its state: `step` starts at 0 and goes up by one every time a
   command runs, and every time the tool's own `stepKey()` (what a command's
   meaning depends on: the segment, the screen, running or not; never the
   ticking clock) comes out different. Every hello and state carries it; the
   phone sends back the step it was showing with each command. A command for
   any other step (a double tap, a press made while the teacher changed
   something at the board, an old message arriving late) is REFUSED: nothing
   runs, the phone gets { t:'ack', ok:false, stale:true, step: <the board's> }
   and the state. The phone shows "Waiting for step N", greys its pad, ignores
   any state older than the newest it has seen, and comes back as soon as the
   board's step N arrives. `Remote.steps(keyFn)` (the board's counter) and
   `Remote.follow()` (the phone's) are the same two pieces 004, 010 and 087
   use in their own vocabularies.

   THE API.
       Remote.host(opts) -> controller, synchronously; its first code is
         ready when `controller.ready` resolves (and onOffer fires).
         opts: title, commands, stateView, state(), onCommand(id, arg),
               heartbeatMs (3000), timeoutMs (9000), label ('gvb-remote'),
               channel (RemoteChannel), timers ({ now, setInterval, clearInterval }),
               raw (false) with onMessage(msg): see RAW MODE above,
               stepKey() -> string: see THE STEP above
       controller: offerPayload, ready, applyAnswer(text) -> Promise,
         push(), status(), onStatus(fn(status)), onOffer(fn(offerPayload)),
         reoffer() -> Promise, close(), stats() { dropped, reoffers, stale },
         step() -> the board's step now,
         send(msg) -> bool (raw mode only)
         status: 'waiting' | 'connected' | 'reconnecting' | 'closed'
       Remote.join(offerPayload, opts) -> Promise<session>   (the phone side)
         session: answerPayload, status(), onStatus(fn), onHello(fn(hello)),
         onState(fn(state)), onAck(fn(id, ok, stale)), onStep(fn({ step, waiting })),
         step(), waiting() -> the step it waits for, or null,
         send(id, arg) -> bool (false while waiting), close()
       Remote.mountPairing(container, controller, opts) -> { el, redraw(), destroy() }
         opts.joinUrl overrides the phone page's address shown in the panel.
       Remote.answerPings(api), Remote.isBeat(msg): the phone half of raw mode.
       Remote.steps(keyFn) -> { current(), ran(), check(step), stamp(obj) }
       Remote.follow({ onNotice }) -> { see(step, board), refused(step, board), stamp(msg), step(), waiting(), notice() }
         notice(): the lasting "board had changed" line, for 4 s or until the next press (AI-321)
         (`board` is the page-load id stamp() adds, so a reloaded board is followed from 0)
       Remote.waitingText(n): the phone's line while it waits.
       Remote.cleanCommands / cleanStateView / cleanState / checkCommand /
         readHello: the validators, pure, exported for the tests. A number
         argument with a `step` is held to it (from `min`, or 0) by the board
         as well as by the phone's box.

   No storage here (the phone page keeps `gvb-remote:last` itself), nothing
   leaves the two devices, and no STUN/TURN: webrtc-pair.js's host candidates
   only, so both devices must be on the same network. */
(function (global) {
  'use strict';

  var VERSION = 1;
  var ID_RE = /^[A-Za-z0-9_.:-]{1,40}$/;
  var MAX_COMMANDS = 40, MAX_VIEW = 20, MAX_CHOICES = 40;

  function str(v, max) {
    if (typeof v !== 'string') return null;
    v = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
    return v ? v.slice(0, max) : null;
  }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }

  /** A declared argument, or null when there is none or it is not one of the two kinds. */
  function cleanArg(a) {
    if (!a || typeof a !== 'object') return null;
    if (a.kind === 'number') {
      var out = { kind: 'number' };
      var min = num(a.min), max = num(a.max), step = num(a.step);
      if (min !== null) out.min = min;
      if (max !== null) out.max = max;
      if (min !== null && max !== null && min > max) return null;
      if (step !== null && step > 0) out.step = step;
      return out;
    }
    if (a.kind === 'choice') {
      if (!Array.isArray(a.choices)) return null;
      var seen = Object.create(null), choices = [];
      a.choices.slice(0, MAX_CHOICES).forEach(function (c) {
        var s = str(c, 60);
        if (s && !seen[s]) { seen[s] = true; choices.push(s); }
      });
      return choices.length ? { kind: 'choice', choices: choices } : null;
    }
    return null;
  }

  /** The command list as it may cross the wire: known fields only, ids unique and well formed. */
  function cleanCommands(list) {
    if (!Array.isArray(list)) return [];
    var seen = Object.create(null), out = [];
    list.slice(0, MAX_COMMANDS).forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      if (typeof c.id !== 'string' || !ID_RE.test(c.id) || seen[c.id]) return;
      var label = str(c.label, 60);
      if (!label) return;
      seen[c.id] = true;
      var cmd = { id: c.id, label: label };
      var group = str(c.group, 40);
      if (group) cmd.group = group;
      if (c.confirm === true) cmd.confirm = true;
      else { var cf = str(c.confirm, 120); if (cf) cmd.confirm = cf; }
      if (c.arg !== undefined) {
        var arg = cleanArg(c.arg);
        if (!arg) return; // a command whose argument cannot be checked is not offered at all
        cmd.arg = arg;
      }
      out.push(cmd);
    });
    return out;
  }

  function cleanStateView(list) {
    if (!Array.isArray(list)) return [];
    var seen = Object.create(null), out = [];
    list.slice(0, MAX_VIEW).forEach(function (v) {
      if (!v || typeof v !== 'object' || typeof v.key !== 'string' || !ID_RE.test(v.key) || seen[v.key]) return;
      var label = str(v.label, 60);
      if (!label) return;
      seen[v.key] = true;
      out.push({ key: v.key, label: label });
    });
    return out;
  }

  /** Only the declared keys, only flat values. */
  function cleanState(state, view) {
    var out = {};
    if (!state || typeof state !== 'object') return out;
    (view || []).forEach(function (v) {
      if (!Object.prototype.hasOwnProperty.call(state, v.key)) return;
      var x = state[v.key];
      if (x === null || typeof x === 'boolean') out[v.key] = x;
      else if (typeof x === 'number') { if (isFinite(x)) out[v.key] = x; }
      else if (typeof x === 'string') out[v.key] = x.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, 200);
    });
    return out;
  }

  /** A phone's { t:'cmd' } against the declared list: { id, arg } to run, or null to drop. */
  function checkCommand(msg, commands) {
    if (!msg || typeof msg !== 'object' || msg.t !== 'cmd' || typeof msg.id !== 'string') return null;
    var cmd = null;
    for (var i = 0; i < commands.length; i++) if (commands[i].id === msg.id) { cmd = commands[i]; break; }
    if (!cmd) return null;
    var has = msg.arg !== undefined && msg.arg !== null;
    if (!cmd.arg) return has ? null : { id: cmd.id };
    if (!has) return null;
    var a = cmd.arg;
    if (a.kind === 'number') {
      if (num(msg.arg) === null) return null;
      if (a.min !== undefined && msg.arg < a.min) return null;
      if (a.max !== undefined && msg.arg > a.max) return null;
      if (a.step !== undefined) {
        // the phone's box steps by `step` from `min`; the board holds it to that
        var k = (msg.arg - (a.min !== undefined ? a.min : 0)) / a.step;
        if (Math.abs(k - Math.round(k)) > 1e-9) return null;
      }
      return { id: cmd.id, arg: msg.arg };
    }
    if (a.kind === 'choice') return a.choices.indexOf(msg.arg) >= 0 ? { id: cmd.id, arg: msg.arg } : null;
    return null;
  }

  /** The host's hello as the phone keeps it, or null if it is not one. */
  function readHello(msg) {
    if (!msg || typeof msg !== 'object' || msg.t !== 'hello' || msg.v !== VERSION) return null;
    var stateView = cleanStateView(msg.stateView);
    return {
      title: str(msg.title, 80) || 'Remote',
      commands: cleanCommands(msg.commands),
      stateView: stateView,
      state: cleanState(msg.state, stateView),
      step: isStep(msg.step) ? msg.step : null
    };
  }

  /* ── the step ────────────────────────────────────────────────────────── */
  function isStep(s) { return typeof s === 'number' && isFinite(s) && s >= 0 && Math.floor(s) === s; }

  /** The board's counter. `keyFn()` names what a command's meaning depends on;
      the step goes up when it comes out different and when a command runs. */
  function steps(keyFn) {
    var step = 0;
    // which page load this counter belongs to: a reloaded board starts at 0
    // again, and a phone that kept its page open must start over with it
    var id = Math.random().toString(36).slice(2, 10);
    function key() {
      if (typeof keyFn !== 'function') return '';
      try { return String(keyFn()); } catch (e) { return last; }
    }
    var last = key();
    function current() {
      var k = key();
      if (k !== last) { last = k; step++; }
      return step;
    }
    return {
      current: current,
      /** A command ran: one step on, whatever it changed. */
      ran: function () { current(); last = key(); step++; return step; },
      /** True only for the step the board is on now. */
      check: function (s) { return isStep(s) && s === current(); },
      stamp: function (obj) { obj.step = current(); obj.board = id; return obj; },
      id: id
    };
  }

  /** The phone's side: the newest step seen, and the one it waits for. */
  var NOTICE_MS = 4000;
  function follow(opts) {
    var latest = -1, waiting = null, board = null;
    // AI-321: a refusal leaves a lasting note, because the board sends the
    // refusal and its fresh state back to back and the "waiting" line then
    // clears at once. It lasts until the next press or NOTICE_MS, whichever is
    // first; opts.onNotice() is called when it appears and when it goes.
    var noticeUntil = 0, noticeTimer = null;
    function noteChanged() { if (opts && typeof opts.onNotice === 'function') opts.onNotice(); }
    function clearNotice() {
      if (noticeTimer) { global.clearTimeout(noticeTimer); noticeTimer = null; }
      if (noticeUntil) { noticeUntil = 0; noteChanged(); }
    }
    function sameBoard(b) {
      if (typeof b !== 'string' || b === board) return;
      if (board !== null) { latest = -1; waiting = null; } // the board page was reloaded: its steps start again
      board = b;
    }
    return {
      /** A state's step. False: older than one already shown, so drop it. A
          state with no step (a board from before steps) is shown as it was.
          `b` is the board's page-load id (Remote.steps' stamp), if it sent one. */
      see: function (s, b) {
        sameBoard(b);
        if (!isStep(s)) return true;
        if (s < latest) return false;
        latest = s;
        if (waiting !== null && s >= waiting) waiting = null;
        return true;
      },
      /** The board refused a command and is on step `s`. */
      refused: function (s, b) {
        sameBoard(b);
        if (isStep(s) && s > latest) waiting = waiting === null ? s : Math.max(waiting, s);
        if (noticeTimer) global.clearTimeout(noticeTimer);
        noticeUntil = Date.now() + NOTICE_MS;
        noticeTimer = global.setTimeout(function () { noticeTimer = null; noticeUntil = 0; noteChanged(); }, NOTICE_MS);
        noteChanged();
        return waiting;
      },
      /** The lasting "not done" line while a refusal is fresh, else null. */
      notice: function () { return noticeUntil && Date.now() < noticeUntil ? REFUSED_TEXT : null; },
      stamp: function (msg) { clearNotice(); if (latest >= 0) msg.step = latest; return msg; },
      step: function () { return latest; },
      waiting: function () { return waiting; },
      reset: function () { latest = -1; waiting = null; clearNotice(); }
    };
  }

  function waitingText(n) { return 'Waiting for step ' + n + ' from the board…'; }
  var REFUSED_TEXT = 'The board had changed since you looked. Check the board, then press again if you still want it.';

  function defaultTimers() {
    return {
      now: function () { return Date.now(); },
      setInterval: function (fn, ms) { return global.setInterval(fn, ms); },
      clearInterval: function (h) { global.clearInterval(h); }
    };
  }

  /* One heartbeat, the same on both sides: a ping every `every` ms while the
     channel is open, and `onLost()` once when nothing at all has arrived for
     `timeout` ms (any message counts as a sign of life, not only a pong). */
  function heartbeat(timers, every, timeout, send, onLost) {
    var handle = null, lastSeen = 0;
    return {
      start: function () {
        lastSeen = timers.now();
        if (handle !== null) timers.clearInterval(handle);
        handle = timers.setInterval(function () {
          if (timers.now() - lastSeen >= timeout) { stopTimer(); onLost(); return; }
          send({ t: 'ping' });
        }, every);
      },
      seen: function () { lastSeen = timers.now(); },
      stop: function () { stopTimer(); }
    };
    function stopTimer() { if (handle !== null) { timers.clearInterval(handle); handle = null; } }
  }

  function host(opts) {
    opts = opts || {};
    var RC = opts.channel || global.RemoteChannel;
    var timers = opts.timers || defaultTimers();
    var label = typeof opts.label === 'string' && opts.label ? opts.label : 'gvb-remote';
    var every = opts.heartbeatMs > 0 ? opts.heartbeatMs : 3000;
    var timeout = opts.timeoutMs > 0 ? opts.timeoutMs : 9000;
    var raw = opts.raw === true;
    var title = str(opts.title, 80) || 'Remote';
    var commands = cleanCommands(opts.commands);
    var stateView = cleanStateView(opts.stateView);
    var listeners = { status: [], offer: [] };
    var gen = 0, api = null, status = 'waiting', closed = false;
    var peerBeats = false; // raw mode: the phone has shown it answers pings
    var stats = { dropped: 0, reoffers: 0, stale: 0 };
    var stepper = steps(opts.stepKey);

    var beat = heartbeat(timers, every, timeout, function (m) { if (api) api.send(m); }, function () { lost(); });

    function emit(kind, v) { listeners[kind].slice().forEach(function (fn) { try { fn(v); } catch (e) { /* a listener's bug is its own */ } }); }
    function setStatus(s) { if (s === status) return; status = s; emit('status', s); }
    function currentState() {
      var s = {};
      if (typeof opts.state === 'function') { try { s = opts.state(); } catch (e) { s = {}; } }
      return cleanState(s, stateView);
    }

    function lost() {
      if (closed || status !== 'connected') return; // once per drop: the second sign of the same drop finds 'reconnecting'
      beat.stop();
      setStatus('reconnecting');
      fresh();
    }

    function handle(m) {
      if (!m || typeof m !== 'object') return;
      if (raw && m.t === 'ping' && !peerBeats) { peerBeats = true; beat.start(); }
      if (m.t === 'ping') { api.send({ t: 'pong' }); return; }
      if (m.t === 'pong') return;
      if (raw) {
        try { if (typeof opts.onMessage === 'function') opts.onMessage(m); }
        catch (e) { /* the tool's own handler; a throw must not stop the channel */ }
        return;
      }
      if (m.t !== 'cmd') return;
      var run = checkCommand(m, commands);
      if (!run) { stats.dropped++; return; }
      if (!stepper.check(m.step)) {
        // meant for another step (or none): nothing runs; the phone is told where the board is
        stats.stale++;
        api.send({ t: 'ack', id: run.id, ok: false, stale: true, step: stepper.current() });
        ctrl.push();
        return;
      }
      var r;
      try { r = typeof opts.onCommand === 'function' ? opts.onCommand(run.id, run.arg) : false; }
      catch (e) { r = false; }
      if (r !== false) stepper.ran();
      var mine = api;
      Promise.resolve(r).then(function (v) { return v !== false; }, function () { return false; }).then(function (okd) {
        if (api !== mine || closed) return;
        api.send({ t: 'ack', id: run.id, ok: okd, step: stepper.current() });
        ctrl.push();
      });
    }

    function open() {
      var my = ++gen;
      peerBeats = false;
      if (ctrl.offerPayload) { ctrl.offerPayload = null; emit('offer', null); }
      var p = RC.host(label).then(function (a) {
        if (my !== gen || closed) { a.close(); return ctrl; }
        api = a;
        ctrl.offerPayload = a.offerPayload;
        a.onOpen(function () {
          if (my !== gen || closed) return;
          setStatus('connected');
          if (raw) return; // no hello, and no heartbeat until the phone pings (an older phone page never does)
          a.send({ t: 'hello', v: VERSION, title: title, commands: commands, stateView: stateView, state: currentState(), step: stepper.current() });
          beat.start();
        });
        a.onClose(function () { if (my === gen) lost(); });
        a.onMessage(function (m) { if (my !== gen || closed) return; beat.seen(); handle(m); });
        emit('offer', a.offerPayload);
        return ctrl;
      });
      return p;
    }

    /* A new code, the old channel closed after the new one is asked for (so its
       late 'close' belongs to an old generation and is ignored). */
    function fresh() {
      stats.reoffers++;
      var old = api;
      api = null;
      var p = open();
      if (old) old.close();
      return p;
    }

    var ctrl = {
      offerPayload: null,
      ready: null,
      applyAnswer: function (text) {
        if (!api) return Promise.reject(new Error('There is no code waiting for a reply yet.'));
        var t = typeof text === 'string' ? text.trim() : '';
        if (!t) return Promise.reject(new Error('Paste the phone\'s reply first.'));
        return Promise.resolve(api.applyAnswer(t));
      },
      push: function () {
        if (!raw && api && status === 'connected') api.send({ t: 'state', state: currentState(), step: stepper.current() });
      },
      /** Raw mode: a tool's own message, as it always sent it. False when there is no open link. */
      send: function (m) {
        if (!raw || !api || status !== 'connected' || !api.isOpen()) return false;
        api.send(m);
        return true;
      },
      raw: raw,
      status: function () { return status; },
      onStatus: function (fn) { listeners.status.push(fn); },
      onOffer: function (fn) { listeners.offer.push(fn); },
      reoffer: function () {
        if (closed) return Promise.resolve(ctrl);
        beat.stop();
        if (status === 'connected') setStatus('reconnecting');
        return fresh();
      },
      close: function () {
        if (closed) return;
        closed = true;
        gen++;
        beat.stop();
        if (api) api.close();
        api = null;
        setStatus('closed');
      },
      stats: function () { return { dropped: stats.dropped, reoffers: stats.reoffers, stale: stats.stale }; },
      step: function () { return stepper.current(); },
      commands: commands,
      stateView: stateView,
      title: title
    };
    ctrl.ready = open();
    return ctrl;
  }

  /* The phone side. Resolves once its reply code (answerPayload) is ready. */
  function join(offerPayload, opts) {
    opts = opts || {};
    var RC = opts.channel || global.RemoteChannel;
    var timers = opts.timers || defaultTimers();
    var every = opts.heartbeatMs > 0 ? opts.heartbeatMs : 3000;
    var timeout = opts.timeoutMs > 0 ? opts.timeoutMs : 9000;
    var listeners = { status: [], hello: [], state: [], ack: [], step: [] };
    var status = 'waiting', hello = null, closed = false, api = null;
    var follower = follow();
    function stepInfo() { emit('step', { step: follower.step(), waiting: follower.waiting() }); }

    function emit(kind) {
      var args = Array.prototype.slice.call(arguments, 1);
      listeners[kind].slice().forEach(function (fn) { try { fn.apply(null, args); } catch (e) { /* the page's own */ } });
    }
    function setStatus(s) { if (s === status) return; status = s; emit('status', s); }
    var beat = heartbeat(timers, every, timeout, function (m) { if (api) api.send(m); }, function () { lost(); });
    function lost() {
      if (closed || status === 'reconnecting') return;
      beat.stop();
      setStatus('reconnecting');
      if (api) api.close();
    }

    return RC.join(offerPayload, { fireIfOpen: true }).then(function (a) {
      api = a;
      a.onOpen(function () { if (!closed) beat.start(); });
      a.onClose(function () { lost(); });
      a.onMessage(function (m) {
        if (closed || status === 'reconnecting' || !m || typeof m !== 'object') return;
        beat.seen();
        if (m.t === 'ping') { a.send({ t: 'pong' }); return; }
        if (m.t === 'hello') {
          var h = readHello(m);
          if (!h) return;
          hello = h;
          follower.reset();
          follower.see(h.step);
          setStatus('connected');
          emit('hello', h);
          stepInfo();
          return;
        }
        if (!hello) return;
        if (m.t === 'state') {
          var was = follower.waiting();
          if (!follower.see(m.step)) return; // older than what is on screen: a late message
          emit('state', cleanState(m.state, hello.stateView));
          if (was !== follower.waiting()) stepInfo();
          else if (isStep(m.step)) stepInfo();
          return;
        }
        if (m.t === 'ack' && typeof m.id === 'string' && ID_RE.test(m.id)) {
          var stale = m.stale === true;
          if (stale) follower.refused(m.step);
          emit('ack', m.id, m.ok === true && !stale, stale);
          if (stale) stepInfo();
        }
      });
      return {
        answerPayload: a.answerPayload,
        status: function () { return status; },
        hello: function () { return hello; },
        onStatus: function (fn) { listeners.status.push(fn); },
        onHello: function (fn) { listeners.hello.push(fn); },
        onState: function (fn) { listeners.state.push(fn); },
        onAck: function (fn) { listeners.ack.push(fn); },
        onStep: function (fn) { listeners.step.push(fn); },
        step: function () { return follower.step(); },
        waiting: function () { return follower.waiting(); },
        send: function (id, arg) {
          if (status !== 'connected' || !a.isOpen() || follower.waiting() !== null) return false;
          var m = { t: 'cmd', id: id };
          if (arg !== undefined && arg !== null) m.arg = arg;
          a.send(follower.stamp(m));
          return true;
        },
        close: function () { closed = true; beat.stop(); a.close(); setStatus('closed'); }
      };
    });
  }

  /* ── raw mode, the phone half ───────────────────────────────────────────
     A tool's own phone page (010's remote.html, 004's mirror.html) keeps its
     own messages and its own look. Two lines make it heartbeat-aware:
         Remote.answerPings(join);                       // after RemoteChannel.join
         join.onMessage(function (m) { if (Remote.isBeat(m)) return; ... });
     It says { t:'ping' } once when the channel opens, which is how the board
     learns this phone answers pings, and answers each ping with a pong. */
  function isBeat(m) { return !!m && typeof m === 'object' && (m.t === 'ping' || m.t === 'pong'); }
  function answerPings(api) {
    api.onOpen(function () { api.send({ t: 'ping' }); });
    api.onMessage(function (m) { if (m && typeof m === 'object' && m.t === 'ping') api.send({ t: 'pong' }); });
    if (api.isOpen && api.isOpen()) api.send({ t: 'ping' });
    return api;
  }

  /* ── the host-side panel ─────────────────────────────────────────────── */

  // The phone page's address, from where this script was loaded:
  // _shared/remote.js -> Tools/remote/remote.html.
  var SCRIPT_SRC = (global.document && global.document.currentScript && global.document.currentScript.src) || '';
  function defaultJoinUrl() {
    try { return new URL('../Tools/remote/remote.html', SCRIPT_SRC || global.location.href).href; }
    catch (e) { return 'Tools/remote/remote.html'; }
  }

  var STATUS_TEXT = {
    waiting: 'Waiting for the phone: scan the code with it, then paste the phone\'s reply here.',
    connected: 'Connected to the phone.',
    reconnecting: 'The link to the phone is closed. A new code is shown: scan it with the phone again and paste its new reply. (A dropped link cannot come back on its own: there is no server to carry a new code between the devices.)',
    closed: 'The phone remote is off.'
  };

  var STYLE = [
    '.remote-pair{display:grid;gap:.6rem;max-width:34rem}',
    '.remote-pair [hidden]{display:none!important}',
    '.remote-pair p{margin:0}',
    '.remote-pair .remote-qr{display:flex;justify-content:center;background:var(--card,Canvas);padding:.4rem;border-radius:8px}',
    '.remote-pair canvas{display:block;max-width:100%;height:auto}',
    '.remote-pair textarea{width:100%;box-sizing:border-box;font-family:ui-monospace,monospace;font-size:.8rem}',
    '.remote-pair .remote-row{display:flex;flex-wrap:wrap;gap:.5rem}',
    '.remote-pair .remote-status{font-weight:600}',
    '.remote-pair .remote-status[data-status="connected"]{color:var(--accent-2,inherit)}',
    '.remote-pair .remote-status[data-status="reconnecting"]{color:var(--err,inherit)}',
    '.remote-pair .remote-url{overflow-wrap:anywhere}'
  ].join('\n');

  var panelCount = 0;
  function mountPairing(container, controller, opts) {
    opts = opts || {};
    var doc = container.ownerDocument || global.document;
    if (!doc.getElementById('gvb-remote-style')) {
      var st = doc.createElement('style');
      st.id = 'gvb-remote-style';
      st.textContent = STYLE;
      doc.head.appendChild(st);
    }
    var n = ++panelCount;
    function el(tag, attrs, text) {
      var e = doc.createElement(tag);
      Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      if (text) e.textContent = text;
      return e;
    }
    var root = el('section', { 'class': 'remote-pair', 'data-remote': 'panel', 'aria-label': 'Phone remote pairing' });
    var help = el('p', { 'class': 'remote-help' });
    var url = opts.joinUrl || defaultJoinUrl();
    help.appendChild(doc.createTextNode('On the phone, open '));
    help.appendChild(el('a', { href: url, 'class': 'remote-url', target: '_blank', rel: 'noopener' }, url.replace(/^https?:\/\//, '')));
    help.appendChild(doc.createTextNode(' and scan this code. Both devices must be on the same Wi-Fi.'));
    var qr = el('div', { 'class': 'remote-qr' });
    var canvas = el('canvas', { 'data-remote': 'offer', role: 'img', 'aria-label': 'Pairing code for the phone' });
    qr.appendChild(canvas);
    var textLabel = el('label', { 'for': 'remoteOfferText' + n }, 'The code as text (to paste instead of scanning):');
    var offerText = el('textarea', { id: 'remoteOfferText' + n, rows: '2', readonly: '', 'data-remote': 'offer-text' });
    var ansLabel = el('label', { 'for': 'remoteAnswer' + n }, 'The phone\'s reply:');
    var answer = el('textarea', { id: 'remoteAnswer' + n, rows: '2', 'data-remote': 'answer', placeholder: 'Paste the code the phone shows' });
    var row = el('div', { 'class': 'remote-row' });
    var connectBtn = el('button', { type: 'button', 'data-remote': 'connect' }, 'Connect');
    var newBtn = el('button', { type: 'button', 'data-remote': 'new-code' }, 'New code');
    row.appendChild(connectBtn); row.appendChild(newBtn);
    var statusEl = el('p', { 'class': 'remote-status', role: 'status', 'data-remote': 'status' });
    var errEl = el('p', { 'class': 'remote-error', role: 'alert', 'data-remote': 'error' });
    [help, qr, textLabel, offerText, ansLabel, answer, row, statusEl, errEl].forEach(function (c) { root.appendChild(c); });
    container.appendChild(root);

    function redraw() {
      var code = controller.offerPayload;
      offerText.value = code || '';
      if (!code) { qr.hidden = true; return; }
      qr.hidden = false; // shown before drawing: a hidden box measures 0
      if (global.QrDraw && global.QrDraw.fit) global.QrDraw.fit(canvas, code);
    }
    function showStatus(s) {
      statusEl.setAttribute('data-status', s);
      statusEl.textContent = STATUS_TEXT[s] || '';
      var pairing = s === 'waiting' || s === 'reconnecting';
      answer.disabled = connectBtn.disabled = !pairing;
      newBtn.disabled = s === 'closed';
      if (pairing) answer.value = '';
      if (s === 'connected') errEl.textContent = '';
    }
    connectBtn.addEventListener('click', function () {
      errEl.textContent = '';
      var empty = !answer.value.trim();
      controller.applyAnswer(answer.value).catch(function (e) {
        var msg = String((e && e.message) || 'unknown error');
        errEl.textContent = empty ? msg : 'That reply did not work: ' + msg.replace(/\.$/, '') + '. Press New code and try again.';
      });
    });
    newBtn.addEventListener('click', function () { errEl.textContent = ''; controller.reoffer(); });
    controller.onOffer(redraw);
    controller.onStatus(showStatus);
    showStatus(controller.status());
    redraw();
    return {
      el: root,
      redraw: redraw,
      destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); }
    };
  }

  global.Remote = {
    VERSION: VERSION,
    host: host,
    join: join,
    mountPairing: mountPairing,
    cleanCommands: cleanCommands,
    cleanStateView: cleanStateView,
    cleanState: cleanState,
    checkCommand: checkCommand,
    readHello: readHello,
    isBeat: isBeat,
    answerPings: answerPings,
    steps: steps,
    follow: follow,
    isStep: isStep,
    waitingText: waitingText,
    REFUSED_TEXT: REFUSED_TEXT,
    STATUS_TEXT: STATUS_TEXT
  };
})(typeof window !== 'undefined' ? window : globalThis);
