/* dkb-present.js — 057's projected "walk the key" (improvement list S21,
 * part 3).
 *
 * One couplet at a time on the whole screen, for a class to key out a
 * specimen together: two big buttons, A and B, the route so far, and at the
 * end the result with its example specimens, and the teacher's pictures of
 * them where there are any (part 4). A "Specimen to try" chip names
 * one of the key's own example specimens for the class to walk, and the
 * result screen says whether that specimen is listed there.
 *
 *   var walk = DkbPresent.mount({
 *     stage:       the (empty) element to fill and put on stage
 *     enterButton: the page's "Present the walk" button
 *     getKey:      () => { title, steps } — the key on screen, read each time
 *     pictureOf:   fn(name) — optional (part 4): an <img src> for that
 *                  example specimen's picture, or '' when it has none
 *     onChange:    fn(active) — optional
 *   });
 *   walk.refresh();   redraw after the key changed (a no-op off stage)
 *   walk.isActive(); walk.enter(); walk.exit();
 *
 * Keys, on stage only (Stage.mount with hotkeysWhenActive; nothing fires
 * while typing): A and B choose; Left arrow or Page Up goes back one couplet;
 * R starts over; N names another specimen; Escape leaves. A presentation
 * clicker sends Page Down / Page Up: Page Down (also Right and Down arrow)
 * moves the highlight between A and B, and Enter, Space or "." (a clicker's
 * blank-screen key on many models) chooses the highlighted one; on a result
 * screen Page Down starts over.
 *
 * Nothing is stored: the route and the specimen live only while presenting.
 * Every string a teacher typed goes in with textContent. Needs stage.js and
 * dkb-walk.js loaded first. */
(function (root) {
  'use strict';

  var W = root.DkbWalk;
  var FLOOR = 28;   // px: the smallest the couplet text is fitted down to (24 is the stage floor)

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function btn(cls, txt, title) {
    var b = el('button', cls, txt);
    b.type = 'button';
    if (title) b.title = title;
    return b;
  }

  function mount(opts) {
    var stage = opts.stage;
    var getKey = opts.getKey;
    var trace = [];
    var specimen = null;   // { name, result, label } or null

    /* ── the frame, built once ─────────────────────────────────────── */
    stage.textContent = '';
    stage.setAttribute('tabindex', '-1');
    var top = el('div', 'ws-top');
    var title = el('h2', 'ws-title');
    title.id = 'wsTitle';
    var topBtns = el('div', 'ws-top-btns');
    var specBtn = btn('secondary ws-btn', 'Another specimen', 'Name another example specimen to walk (N)');
    specBtn.id = 'wsSpecBtn';
    var exitBtn = btn('secondary ws-btn', 'Exit', 'Leave the walk (Esc)');
    exitBtn.id = 'wsExitBtn';
    topBtns.appendChild(specBtn);
    topBtns.appendChild(exitBtn);
    top.appendChild(title);
    top.appendChild(topBtns);

    var chip = el('p', 'ws-chip');
    chip.id = 'wsChip';
    var route = el('p', 'ws-route');
    route.id = 'wsRoute';
    var body = el('div', 'ws-body');
    body.id = 'wsBody';
    body.setAttribute('aria-live', 'polite');

    var foot = el('div', 'ws-foot');
    var backBtn = btn('secondary ws-btn', '← Back', 'Back one couplet (Left arrow)');
    backBtn.id = 'wsBackBtn';
    var restartBtn = btn('secondary ws-btn', 'Start over', 'Start again at couplet 1 (R)');
    restartBtn.id = 'wsRestartBtn';
    var keysHint = el('p', 'ws-keys', 'A or B to choose · ← back · R start over · Esc exit');
    foot.appendChild(backBtn);
    foot.appendChild(restartBtn);
    foot.appendChild(keysHint);

    [top, chip, route, body, foot].forEach(function (n) { stage.appendChild(n); });

    /* ── state ─────────────────────────────────────────────────────── */
    function key() {
      var k = getKey() || {};
      return { title: String(k.title || ''), steps: Array.isArray(k.steps) ? k.steps : [] };
    }
    function current() {
      var k = key();
      trace = W.normalize(k.steps, trace);
      return { k: k, st: W.state(k.steps, trace) };
    }

    function pickSpecimen() {
      var pool = W.specimens(key().steps);
      if (!pool.length) { specimen = null; return; }
      var others = specimen ? pool.filter(function (p) { return p.name.toLowerCase() !== specimen.name.toLowerCase(); }) : pool;
      if (!others.length) others = pool;
      specimen = others[Math.floor(Math.random() * others.length)];
    }

    function choose(letter) {
      var c = current();
      if (c.st.kind !== 'ask') return;
      trace.push({ stepId: c.st.step.id, letter: letter });
      render(true);
    }
    function back() { if (trace.length) { trace.pop(); render(true); } }
    function restart() { if (trace.length) { trace = []; render(true); } }

    /* ── drawing ───────────────────────────────────────────────────── */
    function render(keepFocusOnStage) {
      var c = current(), k = c.k, st = c.st;
      title.textContent = k.title.trim() || 'Walk the key';

      if (specimen) {
        var pool = W.specimens(k.steps);
        var still = pool.filter(function (p) { return p.name.toLowerCase() === specimen.name.toLowerCase(); })[0];
        specimen = still || null;
      }
      chip.textContent = '';
      chip.hidden = !specimen;
      specBtn.hidden = !W.specimens(k.steps).length;
      if (specimen) {
        chip.appendChild(el('span', 'ws-chip-label', 'Specimen to try: '));
        chip.appendChild(el('strong', '', specimen.name));
      }

      route.textContent = '';
      if (trace.length) {
        route.appendChild(el('span', 'ws-route-label', 'Route: '));
        trace.forEach(function (t, i) {
          if (i) route.appendChild(el('span', 'ws-sep', ' › '));
          var s = W.stepById(k.steps, t.stepId);
          var crumb = el('span', 'ws-crumb', W.stepNumber(k.steps, t.stepId) + t.letter);
          crumb.title = W.text(s && s[t.letter], 'text');
          route.appendChild(crumb);
        });
      } else {
        route.appendChild(el('span', 'ws-route-label', 'Start at couplet 1.'));
      }

      body.textContent = '';
      body.setAttribute('data-kind', st.kind);
      if (st.kind === 'empty') {
        body.appendChild(el('p', 'ws-msg', 'This key has no couplets yet. Exit and add one first.'));
      } else if (st.kind === 'ask') {
        var n = W.stepNumber(k.steps, st.step.id);
        body.appendChild(el('p', 'ws-couplet', 'Couplet ' + n));
        var list = el('div', 'ws-choices');
        ['a', 'b'].forEach(function (L) {
          var b = btn('ws-choice', null, 'Choose ' + L.toUpperCase());
          b.setAttribute('data-walk', L);
          b.appendChild(el('span', 'ws-letter', L.toUpperCase()));
          b.appendChild(el('span', 'ws-text', W.text(st.step[L], 'text').trim() || '(no description yet)'));
          b.addEventListener('click', function () { choose(L); });
          list.appendChild(b);
        });
        body.appendChild(list);
      } else if (st.kind === 'result') {
        var result = W.text(st.choice, 'result').trim();
        var ex = W.splitExamples(W.text(st.choice, 'examples'));
        var box = el('div', 'ws-result');
        box.appendChild(el('p', 'ws-result-label', 'Result (choice ' + st.label + ')'));
        box.appendChild(el('p', 'ws-result-name', result));
        box.appendChild(el('p', 'ws-examples', ex.length ? 'Example specimens: ' + ex.join(', ') : 'No example specimens tagged under this result.'));
        var pics = pictures(ex);
        if (pics) { box.classList.add('has-pics'); box.appendChild(pics); }
        if (specimen) {
          var listed = ex.some(function (x) { return x.toLowerCase() === specimen.name.toLowerCase(); });
          var m = el('p', 'ws-match ' + (listed ? 'yes' : 'no'),
            listed ? specimen.name + ' is listed here.'
                   : specimen.name + ' is not listed under this result. Go back and check the choices, or the example list.');
          box.appendChild(m);
        }
        body.appendChild(box);
      } else if (st.kind === 'dead-end') {
        body.appendChild(el('p', 'ws-msg bad', 'Choice ' + st.label + ' is a dead end: it leads to no couplet and names no result.'));
      } else if (st.kind === 'loop') {
        body.appendChild(el('p', 'ws-msg bad', 'Choice ' + st.label + ' leads back to couplet ' + W.stepNumber(k.steps, st.step.id) +
          ', which this route already passed.'));
      }

      keysHint.textContent = 'A or B to choose · ← back · R start over' + (specBtn.hidden ? '' : ' · N another specimen') + ' · Esc exit';
    backBtn.disabled = !trace.length;
      restartBtn.disabled = !trace.length;
      fit();
      if (keepFocusOnStage && handle.isActive()) {
        var a = document.activeElement;
        if (!a || a === document.body || !stage.contains(a) || a.disabled) stage.focus({ preventScroll: true });
      }
    }

    /* The teacher's pictures of this result's example specimens (part 4):
       the chip's specimen first when it is listed here, then the rest in
       list order, at most four, each with its name under it. Nothing is
       drawn for a specimen with no picture. */
    var MAX_PICS = 4;
    function pictures(names) {
      if (typeof opts.pictureOf !== 'function') return null;
      var order = names.slice();
      if (specimen) {
        var i = order.map(function (n) { return n.toLowerCase(); }).indexOf(specimen.name.toLowerCase());
        if (i > 0) order.unshift(order.splice(i, 1)[0]);
      }
      var row = el('div', 'ws-pics');
      order.forEach(function (name) {
        if (row.children.length >= MAX_PICS) return;
        var src = opts.pictureOf(name);
        if (!src) return;
        var fig = el('figure', 'ws-pic');
        var img = document.createElement('img');
        img.alt = 'Picture of ' + name;
        img.src = src;
        img.addEventListener('load', function () { fit(); });
        fig.appendChild(img);
        fig.appendChild(el('figcaption', 'ws-pic-name', name));
        row.appendChild(fig);
      });
      if (row.children.length) row.setAttribute('data-count', String(row.children.length));
      return row.children.length ? row : null;
    }

    /* The couplet text starts big for the back row and comes down a step at a
       time until the whole stage fits the screen, never below FLOOR. Beyond
       that the stage scrolls (a key with a paragraph per couplet). */
    function fit() {
      if (!handle || !handle.isActive()) return;
      var start = Math.max(FLOOR, Math.min(80, Math.round(stage.clientHeight * 0.075)));
      var size = start;
      stage.style.setProperty('--ws-size', size + 'px');
      while (size > FLOOR && stage.scrollHeight > stage.clientHeight + 1) {
        size -= 2;
        stage.style.setProperty('--ws-size', Math.max(FLOOR, size) + 'px');
      }
    }

    /* ── the clicker: move the highlight, choose it ───────────────────── */
    function choiceButtons() { return Array.prototype.slice.call(body.querySelectorAll('.ws-choice')); }
    function nextKey(dir) {
      var c = current();
      if (c.st.kind !== 'ask') { if (dir > 0) restart(); return; }
      var bs = choiceButtons();
      if (!bs.length) return;
      var i = bs.indexOf(document.activeElement);
      var to = i === -1 ? (dir > 0 ? 0 : bs.length - 1) : (i + dir + bs.length) % bs.length;
      bs[to].focus();
    }
    function chooseFocused() {
      var a = document.activeElement;
      if (a && a.classList && a.classList.contains('ws-choice')) { choose(a.getAttribute('data-walk')); return; }
      if (current().st.kind !== 'ask') restart();
    }

    specBtn.addEventListener('click', function () { pickSpecimen(); render(false); });
    backBtn.addEventListener('click', function () { back(); });
    restartBtn.addEventListener('click', function () { restart(); });

    var handle = root.Stage.mount(stage, {
      enterButton: opts.enterButton,
      exitButton: exitBtn,
      labels: { enter: opts.enterButton.textContent, exit: 'Exit' },
      fullscreenKey: false,
      hotkeysWhenActive: true,
      hotkeys: {
        a: function () { choose('a'); },
        b: function () { choose('b'); },
        ArrowLeft: back,
        PageUp: back,
        r: restart,
        n: function () { if (W.specimens(key().steps).length) { pickSpecimen(); render(false); } },
        ArrowRight: function () { nextKey(1); },
        ArrowDown: function () { nextKey(1); },
        PageDown: function () { nextKey(1); },
        ArrowUp: function () { nextKey(-1); },
        '.': chooseFocused
      },
      onChange: function (active) {
        document.body.classList.toggle('walk-presenting', active);
        if (active) {
          trace = [];
          specimen = null;
          pickSpecimen();
          render(true);
          stage.focus({ preventScroll: true });
        } else {
          stage.style.removeProperty('--ws-size');
          if (opts.enterButton && !opts.enterButton.hidden) opts.enterButton.focus({ preventScroll: true });
        }
        if (opts.onChange) opts.onChange(active);
      }
    });
    window.addEventListener('resize', function () { if (handle.isActive()) fit(); });

    return {
      refresh: function () { if (handle.isActive()) render(true); },
      isActive: handle.isActive,
      enter: handle.enter,
      exit: handle.exit,
      /* for the suites: the route as labels */
      route: function () { var k = key(); return W.normalize(k.steps, trace).map(function (t) { return W.stepNumber(k.steps, t.stepId) + t.letter; }); }
    };
  }

  root.DkbPresent = { mount: mount, FLOOR: FLOOR };
})(window);
