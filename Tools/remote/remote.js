/* Tools/remote/remote.js — the generic phone page's script (G05 part 1).

   Scan or paste the board's code, show the reply, then draw the command pad
   the board's tool declared (grouped, native buttons) and the state it sends.
   Everything that arrives is read through Remote.join(), which keeps only the
   fields it knows, and is written here with textContent and never as markup.

   The step (Devon, 2026-12-12): every command carries the board's step this
   page was showing, and the board refuses one meant for another step. Then the
   pad greys out under "Waiting for step N from the board…" until that step's
   state arrives; a state older than the one on screen is never drawn.

   When the link drops the pad stays on screen, disabled, the line at the top
   says "Reconnecting…", and the camera opens again for the board's new code.

   Storage: `gvb-remote:last`, the last board tool's title and the time it
   connected, so the page can say what it was last paired with. No student
   data, nothing else kept. */
(function () {
  'use strict';

  var LAST_KEY = 'gvb-remote:last';
  var $ = function (id) { return document.getElementById(id); };
  var session = null, scanHandle = null, hello = null, everConnected = false;
  var buttons = [];

  function setStatus(text, bad) {
    $('setupStatus').textContent = text;
    $('setupStatus').className = 'status' + (bad ? ' bad' : '');
  }

  var LINE = {
    none: 'Not connected',
    waiting: 'Waiting for the board: paste this reply there and press Connect.',
    connected: 'Connected',
    reconnecting: 'Reconnecting… Scan the board\'s new code with this phone, then paste the new reply on the board.',
    closed: 'Disconnected'
  };
  function setLine(s) {
    var line = $('linkLine');
    line.setAttribute('data-status', s);
    line.textContent = s === 'connected' && hello ? 'Connected to ' + hello.title : LINE[s];
  }

  function readLast() {
    try {
      var v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
      if (v && typeof v.title === 'string' && typeof v.at === 'number') return v;
    } catch (e) { /* not ours, or not JSON */ }
    return null;
  }
  function writeLast(title) {
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ title: title.slice(0, 80), at: Date.now() })); } catch (e) { /* private mode */ }
  }
  function showLast() {
    var last = readLast();
    if (!last) { $('lastLine').hidden = true; return; }
    var when = new Date(last.at);
    $('lastLine').textContent = 'Last paired with ' + last.title + ', ' + when.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + '.';
    $('lastLine').hidden = false;
  }

  /* ── scanning and pasting ────────────────────────────────────────── */
  function stopScan() {
    if (scanHandle) { scanHandle.stop(); scanHandle = null; }
    $('scanBox').hidden = true;
    $('scanBtn').disabled = false;
  }
  function startScan() {
    if (scanHandle || !window.QRScan) return;
    $('scanBox').hidden = false;
    $('scanBtn').disabled = true;
    scanHandle = window.QRScan.scanQRFromCamera($('scanVideo'), {
      onResult: function (text) { stopScan(); connect(text); },
      onError: function (err) {
        stopScan();
        setStatus('The camera is not available (' + ((err && err.message) || 'no camera') + '). Paste the board\'s code instead.', true);
      }
    });
  }
  $('scanBtn').addEventListener('click', startScan);
  $('cancelScanBtn').addEventListener('click', stopScan);
  $('connectBtn').addEventListener('click', function () {
    var v = $('pastePayload').value.trim();
    if (!v) { setStatus('Paste the board\'s code first.', true); return; }
    connect(v);
  });
  $('copyAnswerBtn').addEventListener('click', function () {
    var t = $('answerText').value;
    if (!navigator.clipboard) { setStatus('Select the reply text and copy it.'); return; }
    navigator.clipboard.writeText(t).then(function () { setStatus('Copied.'); }, function () { setStatus('Select the reply text and copy it.'); });
  });

  /* ── the pad ──────────────────────────────────────────────────────── */
  function showStep(info) {
    var line = $('stepLine');
    $('padCard').setAttribute('data-step', String(info.step));
    if (info.waiting !== null) {
      line.textContent = window.Remote.waitingText(info.waiting);
      line.hidden = false;
      setPadEnabled(false);
    } else if (!line.hidden) {
      line.hidden = true;
      line.textContent = '';
      if (session && session.status() === 'connected') setPadEnabled(true);
    }
  }

  function setPadEnabled(on) {
    buttons.forEach(function (b) { b.disabled = !on; });
    $('pad').querySelectorAll('input, select').forEach(function (c) { c.disabled = !on; });
  }

  function buildPad(h) {
    var pad = $('pad');
    pad.textContent = '';
    buttons = [];
    var groups = [], byName = Object.create(null);   // a group named "toString" is a group, not an Object method
    h.commands.forEach(function (c) {
      var g = c.group || '';
      if (!byName[g]) { byName[g] = []; groups.push(g); }
      byName[g].push(c);
    });
    groups.forEach(function (g, gi) {
      var wrap = document.createElement('div');
      wrap.className = 'group';
      var list = document.createElement('div');
      list.className = 'pad';
      if (g) {
        var head = document.createElement('h3');
        head.id = 'padGroup' + gi;
        head.textContent = g;
        wrap.appendChild(head);
        list.setAttribute('role', 'group');
        list.setAttribute('aria-labelledby', head.id);
      }
      byName[g].forEach(function (c, ci) { list.appendChild(commandControl(c, gi + '-' + ci)); });
      wrap.appendChild(list);
      pad.appendChild(wrap);
    });
    if (!h.commands.length) {
      var p = document.createElement('p');
      p.textContent = 'This tool sent no controls.';
      pad.appendChild(p);
    }
  }

  function commandControl(c, key) {
    var box = document.createElement('div');
    box.className = 'cmd';
    var input = null;
    if (c.arg) {
      var label = document.createElement('label');
      label.htmlFor = 'arg-' + key;
      label.textContent = c.label + (c.arg.kind === 'number' && c.arg.min !== undefined && c.arg.max !== undefined ? ' (' + c.arg.min + ' to ' + c.arg.max + ')' : '');
      if (c.arg.kind === 'number') {
        input = document.createElement('input');
        input.type = 'number';
        input.inputMode = 'decimal';
        if (c.arg.min !== undefined) { input.min = String(c.arg.min); input.value = String(c.arg.min); }
        if (c.arg.max !== undefined) input.max = String(c.arg.max);
        if (c.arg.step !== undefined) input.step = String(c.arg.step);
      } else {
        input = document.createElement('select');
        c.arg.choices.forEach(function (ch) {
          var o = document.createElement('option');
          o.value = ch; o.textContent = ch;
          input.appendChild(o);
        });
      }
      input.id = 'arg-' + key;
      box.appendChild(label);
      box.appendChild(input);
    }
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.arg ? 'Send' : c.label;
    if (c.arg) b.setAttribute('aria-label', 'Send ' + c.label);
    b.setAttribute('data-cmd', c.id);
    b.addEventListener('click', function () { press(c, input); });
    box.appendChild(b);
    buttons.push(b);
    return box;
  }

  function press(c, input) {
    if (!session) return;
    var arg;
    if (c.arg && c.arg.kind === 'number') {
      arg = Number(input.value);
      var outside = !isFinite(arg) || input.value.trim() === '' ||
        (c.arg.min !== undefined && arg < c.arg.min) || (c.arg.max !== undefined && arg > c.arg.max);
      if (outside) { cmdStatus('Enter a number' + (c.arg.min !== undefined && c.arg.max !== undefined ? ' from ' + c.arg.min + ' to ' + c.arg.max : '') + '.', true); return; }
      // the board holds a number to its step too (Remote.checkCommand), so say it here rather than send what it drops
      if (c.arg.step !== undefined && !window.Remote.checkCommand({ t: 'cmd', id: c.id, arg: arg }, [c])) {
        cmdStatus('Enter a number in steps of ' + c.arg.step + (c.arg.min !== undefined ? ' from ' + c.arg.min : '') + '.', true);
        return;
      }
    } else if (c.arg) arg = input.value;
    if (c.confirm && !window.confirm(typeof c.confirm === 'string' ? c.confirm : c.label + '?')) return;
    if (session.send(c.id, arg)) cmdStatus('Sent: ' + c.label + '…');
    else if (session.waiting() !== null) cmdStatus('Not sent. Wait for the board to catch up, then press again.', true);
    else cmdStatus('Not sent: the board is not connected.', true);
  }

  function cmdStatus(text, bad) {
    $('cmdStatus').textContent = text;
    $('cmdStatus').className = 'status' + (bad ? ' bad' : '');
  }

  function showState(state) {
    var dl = $('stateList');
    dl.textContent = '';
    if (!hello || !hello.stateView.length) { $('stateCard').hidden = true; return; }
    hello.stateView.forEach(function (v) {
      var dt = document.createElement('dt');
      dt.textContent = v.label;
      var dd = document.createElement('dd');
      var x = Object.prototype.hasOwnProperty.call(state, v.key) ? state[v.key] : null;
      dd.textContent = x === null ? '—' : x === true ? 'Yes' : x === false ? 'No' : String(x);
      dd.setAttribute('data-key', v.key);
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    $('stateCard').hidden = false;
  }

  function labelFor(id) {
    if (!hello) return id;
    for (var i = 0; i < hello.commands.length; i++) if (hello.commands[i].id === id) return hello.commands[i].label;
    return id;
  }

  /* ── connecting ───────────────────────────────────────────────────── */
  function connect(offer) {
    stopScan();
    setStatus('Connecting…');
    if (session) { var old = session; session = null; old.close(); }
    // The last pairing's reply must not stay on screen while the new one is made:
    // pasted on the board it answers an old code and can never connect.
    $('answerText').value = '';
    $('answerCard').hidden = true;
    window.Remote.join(offer).then(function (s) {
      session = s;
      s.onStatus(function (st) {
        if (s !== session) return;
        setLine(st);
        if (st === 'connected') {
          everConnected = true;
          $('scanCard').hidden = true;
          $('answerCard').hidden = true;
          setPadEnabled(true);
          setStatus('');
        } else if (st === 'reconnecting') {
          // Keep the pad where it is, greyed out, and go straight back to the camera.
          setPadEnabled(false);
          $('answerCard').hidden = true;
          $('scanCard').hidden = false;
          $('pastePayload').value = '';
          setStatus('The link dropped. The board shows a new code: scan it or paste its text, then paste this phone\'s new reply on the board.', true);
          startScan();
        }
      });
      s.onHello(function (h) {
        if (s !== session) return;
        hello = h;
        document.title = h.title + ' remote';
        $('title').textContent = h.title;
        buildPad(h);
        $('padCard').hidden = false;
        setPadEnabled(true);
        showState(h.state);
        setLine('connected');
        writeLast(h.title);
      });
      s.onState(function (st) { if (s === session) showState(st); });
      s.onAck(function (id, okd, stale) {
        if (s !== session) return;
        if (stale) cmdStatus('Not done: ' + labelFor(id) + '. ' + window.Remote.REFUSED_TEXT, true);
        else cmdStatus(okd ? 'Done: ' + labelFor(id) : 'The board did not do: ' + labelFor(id), !okd);
      });
      s.onStep(function (info) { if (s === session) showStep(info); });
      $('answerText').value = s.answerPayload;
      $('answerCard').hidden = false;
      if (window.QrDraw) window.QrDraw.fit($('answerCanvas'), s.answerPayload);
      setLine('waiting');
      if (everConnected) setPadEnabled(false);
      setStatus('');
    }, function (err) {
      setStatus('That code did not work: ' + String((err && err.message) || 'unknown error').replace(/\.$/, '') + '.', true);
    });
  }

  showLast();
})();
