/* stations-bank.js — station questions from the shared question bank, for
   019 (Escape Room Builder) and 018 (QR Scavenger Hunt Builder) (Path 12 P2,
   increment 6). The design is that bullet of BACKLOG.md; this header records
   what the build decided.

   Classic script publishing window.StationsBank. Two halves:

   PURE (no DOM, no storage): toStation(q, kind), addTo(set, questions, kind,
   opts), heldIds(set), isBlank(station, kind). A question becomes ONE station
   in the page's own saved shape, with `bankId` set to the question's id (the
   field Stations.read/write and the share state already carry). The words are
   copied; the bank is not read again, so the station works with the bank gone.
     room (019)  prompt -> clue, answer -> accepted answers of a text station.
                 A comma in an answer separates answers on 019, so it becomes
                 a space (a comma between two digits is dropped: "1,000"), and
                 Stations' text matcher reads the result as it read the
                 original. Choices and a picture are not copied.
     hunt (018)  prompt -> content. Two to six choices with an answer that is
                 one of them -> a choice station (correctChoice = its place).
                 Anything else -> a text station with the answer in `note`
                 ("for your eyes only", so it is on the answer key). No numeric
                 station is made from a number-looking answer.
   A question with no question or no answer is refused with a sentence. A
   question whose id is a `bankId` already in the set is "already a station".

   MOUNT: mount(host, { kind, getSet, onAdd }) builds the Question bank card
   into `host`: Questions from, Unit, a ticked list, Tick all shown, Add ticked
   as stations. It reads with QuestionBank.peek() and sources({ peek: true }),
   which write nothing, and stores nothing itself: onAdd(result) is the page's
   save-and-redraw. A page without question-bank.js gets no card.

   Nothing here changes what a student's phone, lock.html, the monitor, a QR
   payload or a printed card does: a bank station is a station typed by hand. */
(function (global) {
  'use strict';

  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function str(v) { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }

  // A 019 answer field is comma-separated: a comma in an answer would be read as two accepted answers.
  function commaFree(answer) {
    return str(answer).replace(/(\d),(\d)/g, '$1$2').replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function why(q) {
    if (!str(q && q.prompt).trim()) return 'It has no question.';
    if (!str(q.answer).trim()) return 'It has no answer.';
    return '';
  }

  function roomStation(q) {
    var answer = str(q.answer).trim();
    var clean = commaFree(answer);
    return {
      station: { clue: str(q.prompt).trim(), answers: clean, hint: '', next: null, image: '', type: 'text', hintCost: 0,
        awardLetter: '', cipherPlain: '', cipherShift: 0, maxAttempts: 0, numericTolerance: null, bankId: q.id },
      commas: clean !== answer
    };
  }

  function huntStation(q) {
    var answer = str(q.answer).trim();
    var choices = Array.isArray(q.choices) ? q.choices.map(function (c) { return str(c).trim(); }).filter(Boolean) : [];
    var at = -1;
    if (choices.length >= 2 && choices.length <= 6) {
      choices.forEach(function (c, i) { if (at < 0 && norm(c) === norm(answer)) at = i; });
    }
    var st = { label: '', content: str(q.prompt).replace(/\s+/g, ' ').trim(), note: '', qType: 'text', choices: [], correctChoice: 0,
      numericAnswer: '', tolerance: '0', hint: '', hintPenalty: '0', codeWord: '', bankId: q.id };
    if (at >= 0) { st.qType = 'choice'; st.choices = choices; st.correctChoice = at; }
    else st.note = 'Answer: ' + answer;
    return { station: st, commas: false };
  }

  /* An open-response question (the bank's isOpenResponse(): the note 161 sends in place of an answer) has no answer a
     student can type, so 019 leaves it out and says why (AI-486). 018 keeps it: a hunt station shows the answer on the
     key only, where the note reads as what it is. */
  var OPEN_WHY = 'It is an open-response question: it has no answer for a student to type, so it is left out.';
  function isOpen(q) {
    var QB = global.QuestionBank;
    return !!QB && typeof QB.isOpenResponse === 'function' && QB.isOpenResponse(q);
  }

  /* { ok, why, station, commas, choices }: `choices` is true when the question had a choice list this station does not carry. */
  function toStation(q, kind) {
    var reason = why(q);
    if (!reason && kind !== 'hunt' && isOpen(q)) reason = OPEN_WHY;
    if (reason || !q || !q.id) return { ok: false, why: reason || 'It has no id.', station: null, commas: false, choices: false };
    var made = kind === 'hunt' ? huntStation(q) : roomStation(q);
    var had = Array.isArray(q.choices) && q.choices.length > 0;
    return { ok: true, why: '', station: made.station, commas: made.commas, choices: had && made.station.qType !== 'choice' };
  }

  function heldIds(set) {
    var out = {};
    ((set && set.stations) || []).forEach(function (s) { if (s && s.bankId) out[s.bankId] = true; });
    return out;
  }

  /* 019 judges a typed answer (AI-477). An answer a student cannot be expected to type exactly: working in it,
     an "..." or a long sentence. Judged by the text alone, and only when NO accepted answer of the station is one
     a student could type (a short answer beside a long one is enough). '' means fine; otherwise the reason.
       - brackets holding an "=", an "...", or two or more words of letters: "29 (7 x 9 = 63, then ...)"
         ("(x + 3)", "(5, -9)", "f(x)" and "2(x + 3)" are fine: no words)
       - a word, a space and then a bracket: "Jamestown (1607)"
       - "..." or the ellipsis character anywhere
       - eight words or more, or more than 80 characters
     No lookbehind: a student's older iPhone cannot read one, and this file is not on it, but the habit stays. */
  var WORKING_WHY = 'It has working or an explanation in it.';
  var LONG_WHY = 'It is long (eight words or more).';
  function letterWords(t) { return (str(t).match(/[A-Za-z\u00C0-\u024F]{2,}/g) || []).length; }
  function hardToTypeOne(a) {
    a = str(a).trim();
    if (!a) return '';
    if (/\.\.\.|\u2026/.test(a)) return WORKING_WHY;
    var re = /[(\[{]([^)\]}]*)[)\]}]/g, m;
    while ((m = re.exec(a))) {
      if (/=/.test(m[1]) || letterWords(m[1]) >= 2) return WORKING_WHY;
    }
    if (/[A-Za-z\u00C0-\u024F]{2,}\s+[(\[{]/.test(a)) return WORKING_WHY;   // "Jamestown (1607)": a student types the name, not the note
    var words = a.split(/\s+/).filter(function (w) { return /[A-Za-z0-9\u00C0-\u024F]/.test(w); }).length;
    if (words >= 8 || a.length > 80) return LONG_WHY;
    return '';
  }
  function typingProblem(raw) {
    var parts = global.Stations && global.Stations.splitAnswers ? global.Stations.splitAnswers(str(raw), true)
      : str(raw).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!parts.length) return '';
    var why = '';
    for (var i = 0; i < parts.length; i++) {
      var r = hardToTypeOne(parts[i]);
      if (!r) return '';
      if (!why) why = r;
    }
    return why;
  }

  function isBlank(s, kind) {
    if (!s) return true;
    if (kind === 'hunt') {
      return !str(s.content).trim() && !str(s.label).trim() && !str(s.note).trim() && !str(s.hint).trim() && !s.image &&
        (s.qType || 'text') === 'text' && !s.bankId;
    }
    return !str(s.clue).trim() && !str(s.answers).trim() && !str(s.hint).trim() && !s.image && (s.type || 'text') === 'text' && !s.bankId;
  }

  /* Appends the stations for `questions` to set.stations (the page's own list, mutated) and says what happened.
     opts.imageOf(q) counts questions whose picture did not come along. A lone empty station is replaced. */
  function addTo(set, questions, kind, opts) {
    var held = heldIds(set);
    var res = { added: 0, already: 0, refused: 0, commas: 0, withChoices: 0, withPicture: 0, hardToType: 0, replacedBlank: false };
    var made = [];
    (questions || []).forEach(function (q) {
      if (q && held[q.id]) { res.already++; return; }
      var t = toStation(q, kind);
      if (!t.ok) { res.refused++; return; }
      held[q.id] = true;
      made.push(t.station);
      res.added++;
      if (t.commas) res.commas++;
      if (kind !== 'hunt' && typingProblem(t.station.answers)) res.hardToType++;
      if (t.choices) res.withChoices++;
      if (opts && opts.imageOf && opts.imageOf(q)) res.withPicture++;
    });
    if (!made.length) return res;
    if (set.stations.length === 1 && isBlank(set.stations[0], kind)) { set.stations.length = 0; res.replacedBlank = true; }
    made.forEach(function (s) { set.stations.push(s); });
    return res;
  }

  function countOf(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function statusText(res, name) {
    var parts = [];
    if (!res.added) parts.push('Nothing added.');
    else parts.push('Added ' + countOf(res.added, 'station') + (name ? ' to “' + name + '”' : '') + ': the question as the clue, the answer as its answer.');
    if (res.already) parts.push(countOf(res.already, 'question') + ' already ' + (res.already === 1 ? 'is a station here' : 'are stations here') + ' and ' + (res.already === 1 ? 'was' : 'were') + ' skipped.');
    if (res.commas) parts.push(countOf(res.commas, 'answer') + ' had a comma, written as a space because a comma separates answers.');
    if (res.hardToType) parts.push(countOf(res.hardToType, 'answer') + ' may be hard for a student to type exactly (' + (res.hardToType === 1 ? 'it contains' : 'they contain') + ' working or ' + (res.hardToType === 1 ? 'is' : 'are') + ' long). A note beside ' + (res.hardToType === 1 ? 'it says' : 'each says') + ' why, so you can shorten ' + (res.hardToType === 1 ? 'it' : 'them') + '. ' + (res.hardToType === 1 ? 'It was' : 'They were') + ' not shortened.');
    if (res.withChoices) parts.push(countOf(res.withChoices, 'question') + ' had answer choices in the bank, which this kind of station does not carry.');
    if (res.withPicture) parts.push(countOf(res.withPicture, 'question') + ' had a picture in the bank, which did not come along.');
    parts.push('The bank itself was not changed.');
    return parts.join(' ');
  }

  var CSS =
    '.sb-list{max-height:15rem;overflow:auto;border:1px solid var(--line);border-radius:6px;padding:.3rem .5rem;margin-bottom:.6rem}' +
    '.sb-row{display:flex;align-items:flex-start;gap:.5rem;font-weight:400;font-size:.85rem;margin:0;padding:.25rem 0;cursor:pointer}' +
    '.sb-row input{width:auto;margin:.2rem 0 0;flex:none}' +
    '.sb-row span.sb-a,.sb-row span.sb-why{display:block;font-size:.8rem}' +
    '.sb-row span.sb-a{color:var(--muted)}' +
    '.sb-row span.sb-why{color:var(--err)}' +
    '.sb-row.sb-off{cursor:default}' +
    '.sb-empty{color:var(--muted);font-size:.85rem;margin:.4rem 0}' +
    '.sb-status{font-size:.82rem;margin:.2rem 0 .6rem}' +
    '.sb-status.error{color:var(--err)}' +
    '.sb-btns{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.4rem}' +
    '.sb-card [hidden]{display:none!important}';

  function isNamed(id) { return typeof id === 'string' && id.indexOf('named:') === 0; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function mount(host, opts) {
    var QB = global.QuestionBank;
    if (!host || !QB || !opts) { if (host) host.hidden = true; return null; }
    var kind = opts.kind === 'hunt' ? 'hunt' : 'room';
    var uid = 'sb' + kind;
    if (!document.getElementById('stationsBankCss')) {
      var st = document.createElement('style'); st.id = 'stationsBankCss'; st.textContent = CSS; document.head.appendChild(st);
    }
    host.classList.add('sb-card');
    host.textContent = '';
    var h = el('div', 'card-title'); h.appendChild(el('span', '', 'Question bank'));
    host.appendChild(h);
    host.appendChild(el('p', 'hint', 'The site’s shared question bank is kept on Quiz / Review Game Board. A ticked question becomes a station: the question as the clue and its answer as the answer. ' +
      'Nothing is added until you press the button, the station is yours to edit, and the bank is not changed.'));
    var lblSrc = el('label', '', 'Questions from'); lblSrc.htmlFor = uid + 'Source';
    var selSrc = el('select'); selSrc.id = uid + 'Source';
    var note = el('p', 'hint'); note.hidden = true;
    var lblUnit = el('label', '', 'Unit'); lblUnit.htmlFor = uid + 'Unit';
    var selUnit = el('select'); selUnit.id = uid + 'Unit';
    var list = el('div', 'sb-list'); list.setAttribute('role', 'group'); list.tabIndex = 0; /* it scrolls: a keyboard must reach it */ list.setAttribute('aria-label', 'Questions to add as stations');
    var refusedNote = el('p', 'hint'); refusedNote.hidden = true;
    var btns = el('div', 'sb-btns');
    var allBtn = el('button', 'secondary btn-secondary', 'Tick all shown'); allBtn.type = 'button';
    var addBtn = el('button', 'btn-primary', 'Add ticked as stations'); addBtn.type = 'button';
    btns.appendChild(allBtn); btns.appendChild(addBtn);
    var status = el('p', 'sb-status'); status.setAttribute('role', 'status');
    [lblSrc, selSrc, note, lblUnit, selUnit, list, refusedNote, btns, status].forEach(function (n) { host.appendChild(n); });

    var ticked = {};
    function say(text, isError) { status.textContent = text || ''; status.classList.toggle('error', !!isError); }
    function setOptions(select, options, keep) {
      select.textContent = '';
      options.forEach(function (o) { var opt = el('option', '', o.label); opt.value = o.value; select.appendChild(opt); });
      select.value = options.some(function (o) { return o.value === keep; }) ? keep : '';
    }
    /* The questions of a source, read fresh; a named set keeps its own order, and a question the set holds twice is listed once. */
    function questionsOfSource(id) {
      var qs;
      try { qs = QB.questionsOf(id, { peek: true }) || []; } catch (e) { qs = []; }
      if (!isNamed(id)) return qs;
      var seen = {};
      return qs.filter(function (q) { if (!q || seen[q.id]) return false; seen[q.id] = true; return true; });
    }
    function shown() { return QB.filter(questionsOfSource(selSrc.value), { unit: selUnit.value }); }
    /* The list as 007 offers it: the bank, then the teacher's named sets (an empty one is left out), then the built-in sets. */
    function sourceList() {
      var list;
      try { list = QB.sources({ peek: true, named: true }); } catch (e) { list = QB.sources({ peek: true }); }
      return list.filter(function (s) { return !s.named || s.count > 0; });
    }
    var lastNamed = null;   // { id, title } of the named set that was chosen, to say so when it is gone
    function usable(q, held) { return toStation(q, kind).ok && !held[q.id]; }

    function render() {
      var sources = sourceList(), wanted = selSrc.value;
      setOptions(selSrc, sources.map(function (s) { return { value: s.id, label: QB.sourceLabel(s) }; }), wanted);
      if (wanted && selSrc.value !== wanted) {
        ticked = {};
        say(isNamed(wanted) && lastNamed && lastNamed.id === wanted
          ? '“' + lastNamed.title + '” is not in your named sets any more, so the list shows My question bank.'
          : 'That set is not there any more, so the list shows My question bank.', true);
      }
      var chosen = sources.filter(function (s) { return s.id === selSrc.value; })[0];
      lastNamed = chosen && chosen.named ? { id: chosen.id, title: chosen.title } : null;
      var seed = !!chosen && chosen.readOnly, named = !!chosen && !!chosen.named;
      var gone = 0;
      if (named) { try { gone = QB.namedSetQuestions(chosen.id.slice(6), { peek: true }).missing || 0; } catch (e) { gone = 0; } }
      note.hidden = !seed && !named;
      note.textContent = seed ? 'These come with ' + chosen.source + ' and are read-only. ' + chosen.note
        : named ? 'Your named set, in its own order. Make and change named sets on Quiz / Review Game Board.' +
          (gone ? ' ' + countOf(gone, 'question') + ' in it cannot be found on this page, and ' + (gone === 1 ? 'is' : 'are') + ' left out.' : '') : '';
      var all = questionsOfSource(selSrc.value);
      setOptions(selUnit, [{ value: '', label: 'All units' }].concat(QB.distinct(all, 'unit').map(function (u) { return { value: u, label: u }; })), selUnit.value);
      var held = heldIds(opts.getSet()), rows = shown(), off = 0;
      list.textContent = '';
      if (!rows.length) {
        list.appendChild(el('p', 'sb-empty', all.length ? 'No questions in this unit.'
          : (named ? 'This named set has no questions that can be found on this page.' : seed ? 'This set has no questions.' : 'Your question bank is empty. Add questions on Quiz / Review Game Board, or choose a built-in set above.')));
      }
      rows.forEach(function (q) {
        var t = toStation(q, kind), isHeld = !!held[q.id], ok = t.ok && !isHeld;
        var row = el('label', 'sb-row' + (ok ? '' : ' sb-off'));
        var box = el('input'); box.type = 'checkbox'; box.disabled = !ok; box.checked = ok && !!ticked[q.id];
        box.addEventListener('change', function () { if (box.checked) ticked[q.id] = true; else delete ticked[q.id]; });
        var words = el('span');
        words.appendChild(el('span', 'sb-q', q.prompt || '(no question)'));
        words.appendChild(el('span', 'sb-a', q.answer || '(no answer)'));
        if (isHeld) { off++; words.appendChild(el('span', 'sb-a', 'Already a station here.')); }
        else if (!t.ok) { off++; words.appendChild(el('span', 'sb-why', 'Cannot be a station. ' + t.why)); }
        else if (kind !== 'hunt' && typingProblem(t.station.answers)) words.appendChild(el('span', 'sb-a', 'Hard to type exactly: you can shorten the answer after adding it.'));
        row.appendChild(box); row.appendChild(words); list.appendChild(row);
      });
      var open = kind === 'hunt' ? 0 : rows.filter(isOpen).length;
      refusedNote.hidden = !off;
      refusedNote.textContent = off ? countOf(off, 'question') + ' shown here cannot be added, and ' + (off === 1 ? 'it says' : 'each says') + ' why.' +
        (open ? ' ' + countOf(open, 'question') + (open === 1 ? ' is an open-response question' : ' are open-response questions') + ' and ' + (open === 1 ? 'is' : 'are') + ' left out.' : '') +
        (open && open === rows.length ? ' Nothing here can be added.' : '') : '';
    }

    selSrc.addEventListener('change', function () { ticked = {}; selUnit.value = ''; say(''); render(); });
    /* The bank is edited on another page: what is listed follows it when this tab is looked at again. */
    function bankText() { try { return global.localStorage.getItem('gvb-question-bank'); } catch (e) { return null; } }
    var bankSeen = bankText();
    /* Only when the bank really changed: drawing the list again as the tab gets the focus would swallow the very click that gave it. */
    function refreshFromBank() {
      var now = bankText();
      if (!host.isConnected || now === bankSeen) return;
      bankSeen = now;
      render();
    }
    if (global.addEventListener) {
      global.addEventListener('storage', function (e) { if (e.key === null || e.key === 'gvb-question-bank') refreshFromBank(); });
      global.addEventListener('focus', refreshFromBank);
    }
    selUnit.addEventListener('change', render);
    allBtn.addEventListener('click', function () {
      var held = heldIds(opts.getSet());
      shown().forEach(function (q) { if (usable(q, held)) ticked[q.id] = true; });
      render();
    });
    addBtn.addEventListener('click', function () {
      var set = opts.getSet();
      if (!set) return;
      var chosenBefore = selSrc.value;
      render();   // the set may have been renamed or deleted on another page since the list was drawn
      if (selSrc.value !== chosenBefore) return;
      var picked = shown().filter(function (q) { return ticked[q.id]; });
      if (!picked.length) { say('Tick the questions to add first.', true); return; }
      var res = addTo(set, picked, kind, { imageOf: QB.imageOf ? function (q) { return QB.imageOf(q); } : null });
      ticked = {};
      if (res.added && opts.onAdd) opts.onAdd(res);
      render();
      say(statusText(res, set.name));
    });
    render();
    return { render: render };
  }

  global.StationsBank = { typingProblem: typingProblem, toStation: toStation, addTo: addTo, heldIds: heldIds, isBlank: isBlank, commaFree: commaFree, statusText: statusText, mount: mount };
}(typeof window !== 'undefined' ? window : globalThis));
