/* projector-remote.js — a phone remote for a projector tool, in one call.
   `window.ProjectorRemote`, a plain global script (wishlist 2026-12-13 WE16,
   part 1). Load it after _shared/webrtc-pair.js, remote-channel.js, remote.js,
   vendor/qrcode/qrcode.js and qr-draw.js; the phone opens the generic page,
   Tools/remote/remote.html. There is no phone page of its own to write.

   A projector tool that steps through items (a sentence, a card, a passage)
   has the same four buttons: Next, Back, Reveal, Shuffle. It hands over what
   it already has:

       var phone = ProjectorRemote.attach({
         title: 'Daily Editing',
         mount: document.getElementById('phoneRemote'),   // where the panel goes
         next: function () { ... },      // each optional: no function, no button
         back: function () { ... },
         reveal: function () { ... },    // shows the answer on the board
         shuffle: function () { ... },
         enabled: function () { return true; },    // false: the board is not showing items now
         note: 'text',                  // optional: the line above the code (SimKit.remote words its own)
         current: function () { return { item: 'Sentence 3 of 24', answer: 'The fix', key: 'b3', revealed: false }; }
       });
       ... phone.push() whenever the board changed ...

   WHAT THE PHONE SEES. The pad (the commands that were given) and a state:
   `item` (what the board shows now), `answer` (the answer to it), and, when
   `current()` gives `revealed`, whether the board is showing the answer. The
   answer goes to the phone only: nothing here draws it on the board, and
   Reveal runs the tool's own reveal, exactly as its own button does.

   THE STEP is the board's (Remote.steps, AI-319): a command runs only for the
   step the phone was looking at, so a double tap, a press made while the
   teacher moved on at the board, or an old message arriving late is refused
   and the phone is told where the board is. The step moves when the item
   changes (`key`, else the item's text) and when a command runs.

   THE PANEL is a collapsible <details>, closed. Nothing is started until the
   teacher opens it the first time (no pairing code is made, no connection
   is tried), so the tool is exactly as it was until then. A link that drops
   is never revived silently: Remote shows a NEW code and the teacher has to
   scan it again (see remote.js, "A DROPPED LINK CANNOT COME BACK BY ITSELF").

   Pure parts, exported for the tests: spec(opts) -> { commands, stateView,
   state, stepKey, onCommand }; clip(text).

   Nothing is stored here and nothing leaves the two devices. */
(function (global) {
  'use strict';

  var MAX = 190;           // Remote cuts a state string at 200
  var COMMANDS = [
    { id: 'next', label: 'Next', group: 'Board', fn: 'next' },
    { id: 'back', label: 'Back', group: 'Board', fn: 'back' },
    { id: 'reveal', label: 'Reveal', group: 'Board', fn: 'reveal' },
    { id: 'shuffle', label: 'Shuffle', group: 'Board', fn: 'shuffle' }
  ];

  /** One line of text for the phone, cut to what a state string may hold. */
  function clip(text) {
    var s = String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim();
    return s.length > MAX ? s.slice(0, MAX - 1) + '\u2026' : s;
  }

  function read(opts) {
    var c = null;
    try { c = typeof opts.current === 'function' ? opts.current() : null; } catch (e) { c = null; }
    return c && typeof c === 'object' ? c : {};
  }

  /** What Remote.host needs, built from the tool's own functions. */
  function spec(opts) {
    opts = opts || {};
    var commands = [];
    COMMANDS.forEach(function (c) {
      if (typeof opts[c.fn] === 'function') commands.push({ id: c.id, label: c.label, group: c.group });
    });
    var stateView = [
      { key: 'item', label: 'On the board' },
      { key: 'answer', label: 'Answer (this phone only)' }
    ];
    var hasShown = false;
    function state() {
      var c = read(opts);
      var out = { item: clip(c.item), answer: clip(c.answer) };
      if (typeof c.revealed === 'boolean') { out.shown = c.revealed ? 'Showing the answer' : 'Answer hidden'; }
      return out;
    }
    // the view must list `shown` for the phone to keep it: decided once, from what the tool gives now
    if (typeof read(opts).revealed === 'boolean') { hasShown = true; stateView.push({ key: 'shown', label: 'Board' }); }
    function stepKey() {
      var c = read(opts);
      return String(c.key !== undefined && c.key !== null ? c.key : c.item);
    }
    function onCommand(id) {
      var def = null;
      COMMANDS.forEach(function (c) { if (c.id === id) def = c; });
      if (!def || typeof opts[def.fn] !== 'function') return false;
      if (typeof opts.enabled === 'function') {
        var on = false;
        try { on = opts.enabled() !== false; } catch (e) { on = false; }
        if (!on) return false;
      }
      var r;
      try { r = opts[def.fn](); } catch (e) { return false; }
      return r !== false;
    }
    return { commands: commands, stateView: stateView, state: state, stepKey: stepKey, onCommand: onCommand, hasShown: hasShown };
  }

  var STYLE = [
    '.projector-remote{margin:1rem 0;border:1px solid var(--line,#c8ccd2);border-radius:10px;background:var(--card,#fff);color:var(--ink,inherit)}',
    '.projector-remote>summary{cursor:pointer;padding:.6rem .9rem;font-weight:600;min-height:44px;display:flex;align-items:center}',
    '.projector-remote[open]>summary{border-bottom:1px solid var(--line,#c8ccd2)}',
    '.projector-remote .pr-body{padding:.6rem .9rem .9rem;display:grid;grid-template-columns:minmax(0,1fr);gap:.5rem}',
    '.projector-remote .pr-note{margin:0;color:var(--muted,inherit);font-size:.9rem}',
    '.projector-remote .remote-pair{max-width:34rem}',
    '.projector-remote .remote-pair textarea{width:100%;box-sizing:border-box;font:.8rem/1.3 ui-monospace,monospace;color:var(--ink,inherit);background:var(--card,#fff);border:1px solid var(--line-strong,#8a8f98);border-radius:6px}',
    '.projector-remote .remote-pair canvas{max-width:100%;height:auto}',
    '@media (min-width:900px){.projector-remote .pr-body{grid-template-columns:minmax(0,1fr)}}'
  ].join('\n');

  /** Runs a phone command and leaves the teacher's place at the board as it was: the field with the focus, its caret and
      selection. A page's own button may move the focus for a click; a press on the phone is not a click at the board.
      Left alone when the command opened a dialog, or when the field is gone, hidden or holds other text now. */
  function keepPlace(run) {
    var doc = global.document, was = doc && doc.activeElement, text, a = null, b = null, dir;
    if (!was) return run();
    try { text = was.value; a = was.selectionStart; b = was.selectionEnd; dir = was.selectionDirection; } catch (e) { a = null; }
    try { return run(); } finally {
      try {
        if (!doc.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')) {
          if (doc.activeElement !== was) {
            if (was === doc.body) { if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur(); }
            else if (doc.contains(was) && was.getClientRects().length && !was.disabled) was.focus({ preventScroll: true });
          }
          if (typeof a === 'number' && doc.activeElement === was && was.value === text &&
              (was.selectionStart !== a || was.selectionEnd !== b)) was.setSelectionRange(a, b, dir || 'none');
        }
      } catch (e) { /* the place is a courtesy: the command has run */ }
    }
  }

  function attach(opts) {
    opts = opts || {};
    var doc = global.document;
    var s = spec(opts);
    var remote = null, started = false;
    var host = typeof opts.mount === 'string' ? doc.querySelector(opts.mount) : opts.mount;
    if (!host) host = doc.body;

    if (!doc.getElementById('gvb-projector-remote-style')) {
      var st = doc.createElement('style');
      st.id = 'gvb-projector-remote-style';
      st.textContent = STYLE;
      doc.head.appendChild(st);
    }
    var details = doc.createElement('details');
    details.className = 'projector-remote';
    details.setAttribute('data-projector-remote', 'panel');
    var summary = doc.createElement('summary');
    summary.textContent = 'Phone remote';
    var body = doc.createElement('div');
    body.className = 'pr-body';
    var note = doc.createElement('p');
    note.className = 'pr-note';
    var what = s.commands.map(function (c) { return c.label; });
    note.textContent = typeof opts.note === 'string' ? opts.note : 'Pair a phone to ' + what.join(', ').replace(/, ([^,]*)$/, ' and $1') +
      ' from your seat. The answer shows on the phone only, never on the board. ' +
      'If the link drops it does not come back by itself: scan the new code the board shows.';
    var slot = doc.createElement('div');
    slot.setAttribute('data-projector-remote', 'slot');
    body.appendChild(note);
    body.appendChild(slot);
    details.appendChild(summary);
    details.appendChild(body);
    host.appendChild(details);

    function start() {
      if (started) return;
      started = true;
      var R = global.Remote;
      if (!R || typeof R.host !== 'function' || typeof R.mountPairing !== 'function') {
        note.textContent = 'The phone remote did not load on this page, so it cannot pair.';
        return;
      }
      try {
        var hostOpts = {
          title: opts.title || 'Projector',
          commands: s.commands,
          stateView: s.stateView,
          state: s.state,
          stepKey: s.stepKey,
          onCommand: s.onCommand
        };
        if (opts.hostOptions) Object.keys(opts.hostOptions).forEach(function (k) { hostOpts[k] = opts.hostOptions[k]; });
        var command = hostOpts.onCommand;
        hostOpts.onCommand = function () { var self = this, args = arguments; return keepPlace(function () { return command.apply(self, args); }); };
        remote = R.host(hostOpts);
        R.mountPairing(slot, remote, opts.joinUrl ? { joinUrl: opts.joinUrl } : undefined);
      } catch (e) {
        remote = null;
        note.textContent = 'This browser cannot pair a phone (' + String((e && e.message) || e) + ').';
      }
    }
    details.addEventListener('toggle', function () { if (details.open) start(); });
    if (details.open) start();

    return {
      details: details,
      /** The board changed: tell a paired phone. A no-op until the panel was opened. */
      push: function () { if (remote) { try { remote.push(); } catch (e) { /* the board must not break on the phone */ } } },
      controller: function () { return remote; },
      destroy: function () {
        if (remote) { try { remote.close(); } catch (e) { /* closing twice */ } remote = null; }
        if (details.parentNode) details.parentNode.removeChild(details);
      }
    };
  }

  global.ProjectorRemote = { attach: attach, spec: spec, clip: clip, keepPlace: keepPlace, COMMANDS: COMMANDS.map(function (c) { return c.id; }) };
})(typeof window !== 'undefined' ? window : globalThis);
