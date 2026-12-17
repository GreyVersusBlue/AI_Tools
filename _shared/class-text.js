/* class-text.js — "the book the class is reading right now", set once and used by
   the reading tools (wishlist WE13, part A: 072 and 105 adopt it first).

   A teacher typed "Esperanza Rising", its author and the main characters into
   072 Plot Diagram Builder, again into 105 Characterization Organizer, again
   into a vocabulary list. This keeps ONE record, and each adopting page gets a
   "Use class text" button that copies it into the page's own fields.

   WHAT IS STORED. One key, `gvb-class-text`, through _shared/store.js (a Store
   envelope, version 1), holding one object

       { title, author, chapters[<=60], characters[<=20] }

   Every string is trimmed, its spaces collapsed and capped (title 200, author
   120, a chapter 120, a character 80); blank chapters and characters are
   dropped, a character listed twice (case-folded) is kept once. The characters
   are the BOOK's characters. Nothing here is student data, and the editor says
   so beside the field, so a teacher does not type a student's name. The
   year-end rollover keeps the key (the teacher is still reading the book, or
   will retype one line); the registry row says so.

   WHAT SET DOES BESIDES STORING. set() hands { title, author } to
   BookTitles.add() (_shared/book-titles.js) when that module is loaded, so the
   class's book is offered as a suggestion in 027, 033 and 049 too. That list's
   shape is unchanged and add() never overwrites. Clearing the class text does
   not remove the title from that list.

   THE RULES FOR AN ADOPTER (use):
     - "Use class text" fills EMPTY fields only. A field that already holds
       text is never touched without a confirm that names each field, what it
       holds now and what it would become; Cancel leaves everything as typed.
     - An arrival with ?usetext=1 (the link 027 will carry, part C) fills empty
       fields only, asks nothing, and is honoured ONCE: the parameter is taken
       out of the address bar as it is read, so a reload or a bookmark does not
       fill again.
     - The page never writes the class text; only this module's editor does.

   API (window.ClassText; a plain global script; load store.js first, and
   book-titles.js if the book should join the shared list):
     KEY, MAX_CHAPTERS, MAX_CHARACTERS
     clean(raw)              a clean { title, author, chapters, characters } from
                             anything; text areas may pass a string for the two
                             lists (one per line)
     isEmpty(rec)            true when nothing is set
     get()                   the stored class text, always a clean record (empty
                             when nothing is stored or what is stored is junk)
     set(rec)                cleans and stores; an empty record removes the key.
                             Returns { ok, record }
     clear()                 removes the key
     use(rec, plan, opts)    applies a plan (see below): returns
                             { filled, replaced, kept } lists of field labels
     mountEditor(el, opts)   builds the bar in `el`: "Use class text" and "Edit
                             class text…" buttons, a status line, and the editor
                             dialog. opts.plan(rec) returns the page's plan.
                             Returns { use, edit, arrive, note }
     parseLines(text, max, cap)   the lines of a text area, cleaned

   A PLAN is what the page offers for a given class text:
     { fills:      [{ label, run() }]                     fields that are empty
       overwrites: [{ label, current, next, run() }] }    fields that hold text
   The page decides what is empty; this file decides what may be replaced. Text
   from the record reaches the page only through `value` and `textContent`. */
(function (global) {
  'use strict';

  var KEY = 'gvb-class-text';
  var MAX_TITLE = 200;
  var MAX_AUTHOR = 120;
  var MAX_CHAPTER = 120;
  var MAX_CHARACTER = 80;
  var MAX_CHAPTERS = 60;
  var MAX_CHARACTERS = 20;
  var PARAM = 'usetext';
  var STYLE_ID = 'class-text-style';

  function store() { return global.Store || null; }

  function squash(s, max) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function asLines(v) {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return v.split(/\r?\n/);
    return [];
  }

  /** Cleaned lines: squashed, blanks dropped, optionally deduped (case-folded), capped. */
  function cleanList(v, max, cap, dedupe) {
    var seen = {}, out = [];
    asLines(v).forEach(function (line) {
      if (out.length >= max) return;
      var s = squash(line, cap);
      if (!s) return;
      var k = s.toLowerCase();
      if (dedupe) { if (Object.prototype.hasOwnProperty.call(seen, k)) return; seen[k] = true; }
      out.push(s);
    });
    return out;
  }

  function parseLines(text, max, cap) { return cleanList(text, max, cap || MAX_CHAPTER, false); }

  function clean(raw) {
    var o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
      title: squash(o.title, MAX_TITLE),
      author: squash(o.author, MAX_AUTHOR),
      chapters: cleanList(o.chapters, MAX_CHAPTERS, MAX_CHAPTER, false),
      characters: cleanList(o.characters, MAX_CHARACTERS, MAX_CHARACTER, true)
    };
  }

  function isEmpty(rec) {
    var r = clean(rec);
    return !r.title && !r.author && !r.chapters.length && !r.characters.length;
  }

  function get() {
    if (!store()) return clean(null);
    return clean(global.Store.get(KEY, { default: null, version: 1 }));
  }

  function clear() {
    if (store()) global.Store.remove(KEY);
  }

  function set(rec) {
    var r = clean(rec);
    if (!store()) return { ok: false, record: r };
    if (isEmpty(r)) { global.Store.remove(KEY); return { ok: true, record: r }; }
    // Spelled out as Store.set(KEY, ...) so check:registry's scan sees the write.
    var res = global.Store.set(KEY, r, { version: 1 });
    if (r.title && global.BookTitles && typeof global.BookTitles.add === 'function') {
      global.BookTitles.add({ title: r.title, author: r.author });
    }
    return { ok: !!(res && res.ok), record: r };
  }

  /* ---------- applying a plan ---------- */

  function quote(s) {
    var t = String(s);
    return '"' + (t.length > 60 ? t.slice(0, 57) + '...' : t) + '"';
  }

  /** Runs the fills, then, if the page offered overwrites and the teacher
      agrees, those. opts.confirm(text) -> bool (default window.confirm);
      opts.noOverwrite skips the overwrites without asking. */
  function use(rec, plan, opts) {
    opts = opts || {};
    var out = { filled: [], replaced: [], kept: [] };
    if (!plan) return out;
    (plan.fills || []).forEach(function (f) { f.run(); out.filled.push(f.label); });
    var over = plan.overwrites || [];
    if (!over.length) return out;
    if (opts.noOverwrite) { over.forEach(function (o) { out.kept.push(o.label); }); return out; }
    var ask = opts.confirm || function (t) { return global.confirm(t); };
    var lines = over.map(function (o) { return '- ' + o.label + ': ' + quote(o.current) + ' becomes ' + quote(o.next); });
    var yes = ask('Replace what you typed with the class text?\n\n' + lines.join('\n') + '\n\nOK replaces these; Cancel keeps what you typed.');
    over.forEach(function (o) {
      if (yes) { o.run(); out.replaced.push(o.label); } else out.kept.push(o.label);
    });
    return out;
  }

  function summary(res) {
    var bits = [];
    if (res.filled.length) bits.push('Filled in ' + res.filled.join(', ') + '.');
    if (res.replaced.length) bits.push('Replaced ' + res.replaced.join(', ') + '.');
    if (res.kept.length) bits.push('Kept what you typed in ' + res.kept.join(', ') + '.');
    if (!bits.length) bits.push('Nothing to fill in: every field already holds the class text.');
    return bits.join(' ');
  }

  /* ---------- the bar and the dialog ---------- */

  function ensureStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '.ct-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:0}' +
      '.ct-bar[hidden]{display:none}' +
      '.ct-btn{font:inherit;font-size:.9rem;font-weight:600;line-height:1.2;margin:0;padding:.5rem .9rem;min-height:40px;cursor:pointer;border-radius:6px;border:1px solid var(--line-strong,#9a988c);background:var(--card,#fff);color:var(--ink,#1f2430)}' +
      '.ct-btn:hover{background:var(--card-2,#f1f0ea);border-color:var(--muted,#5b6070)}' +
      '.ct-btn.ct-primary{background:var(--accent,#1f3550);border-color:var(--accent,#1f3550);color:var(--accent-ink,#fff)}' +
      '.ct-btn.ct-primary:hover{filter:brightness(1.12);background:var(--accent,#1f3550)}' +
      '.ct-btn:focus-visible,.ct-dlg input:focus-visible,.ct-dlg textarea:focus-visible{outline:3px solid var(--focus,#1f6fb2);outline-offset:2px}' +
      '.ct-status{flex:1 1 220px;min-width:0;margin:0;font-size:.88rem;color:var(--ink,#1f2430);overflow-wrap:anywhere}' +
      '.ct-dlg{box-sizing:border-box;width:min(calc(100% - 24px),560px);max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);padding:0;border:1px solid var(--line-strong,#9a988c);border-radius:12px;background:var(--card,#fff);color:var(--ink,#1f2430);box-shadow:0 20px 60px rgba(0,0,0,.4);overflow:hidden;font-family:inherit;font-size:.95rem;line-height:1.4}' +
      '.ct-dlg::backdrop{background:rgba(10,10,14,.55)}' +
      '.ct-form{display:flex;flex-direction:column;max-height:calc(100vh - 26px);max-height:calc(100dvh - 26px);margin:0}' +
      '.ct-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px 6px}' +
      '.ct-head h2{font-size:1.1rem;margin:0}' +
      '.ct-body{padding:4px 18px 8px;overflow:auto;min-height:0}' +
      '.ct-note{margin:0 0 10px;font-size:.85rem;color:var(--ink,#1f2430);opacity:.8}' +
      '.ct-dlg label{display:block;font-weight:600;font-size:.85rem;margin:10px 0 4px}' +
      '.ct-dlg input,.ct-dlg textarea{box-sizing:border-box;display:block;width:100%;font:inherit;font-size:.92rem;padding:.45rem .55rem;border:1px solid var(--line-strong,#9a988c);border-radius:6px;background:var(--card,#fff);color:var(--ink,#1f2430)}' +
      '.ct-dlg textarea{resize:vertical;min-height:4.5em}' +
      '.ct-hint{margin:3px 0 0;font-size:.8rem;color:var(--ink,#1f2430);opacity:.8}' +
      '.ct-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;padding:10px 18px 14px;border-top:1px solid var(--line,#dcdad2)}' +
      '.ct-foot .ct-end{display:flex;gap:8px;flex-wrap:wrap}' +
      '@media (max-width:420px){.ct-foot .ct-btn{flex:1 1 auto}}';
    doc.head.appendChild(st);
  }

  function node(doc, tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function buildDialog(doc, onSave) {
    var dlg = node(doc, 'dialog', 'ct-dlg');
    var titleId = 'ct-title-' + Math.random().toString(36).slice(2, 8);
    dlg.setAttribute('aria-labelledby', titleId);
    var form = node(doc, 'form', 'ct-form');
    form.setAttribute('method', 'dialog');
    form.noValidate = true;

    var head = node(doc, 'div', 'ct-head');
    var h = node(doc, 'h2', null, 'Class text');
    h.id = titleId;
    head.appendChild(h);
    form.appendChild(head);

    var body = node(doc, 'div', 'ct-body');
    body.appendChild(node(doc, 'p', 'ct-note',
      'The book your class is reading now. Set it once here and each reading tool can fill it in. It stays in this browser and is kept when you start a new school year.'));

    function field(id, labelText, el, hint) {
      var l = node(doc, 'label', null, labelText);
      el.id = id;
      l.setAttribute('for', id);
      body.appendChild(l);
      body.appendChild(el);
      var p = null;
      if (hint) { p = node(doc, 'p', 'ct-hint', hint); p.id = id + '-hint'; el.setAttribute('aria-describedby', p.id); body.appendChild(p); }
      return p;
    }
    var uid = titleId.replace('ct-title-', '');
    var inTitle = node(doc, 'input'); inTitle.type = 'text'; inTitle.maxLength = MAX_TITLE; inTitle.autocomplete = 'off';
    var inAuthor = node(doc, 'input'); inAuthor.type = 'text'; inAuthor.maxLength = MAX_AUTHOR; inAuthor.autocomplete = 'off';
    var taChap = node(doc, 'textarea'); taChap.rows = 4;
    var taChars = node(doc, 'textarea'); taChars.rows = 4;
    field('ct-title-' + uid + 'f', 'Book title', inTitle);
    field('ct-author-' + uid, 'Author', inAuthor);
    var chapHint = field('ct-chapters-' + uid, 'Chapters or sections', taChap, 'One per line, up to ' + MAX_CHAPTERS + '.');
    var charHint = field('ct-characters-' + uid, 'Main characters in the book', taChars,
      'One per line, up to ' + MAX_CHARACTERS + '. Characters in the book only: no student names.');
    form.appendChild(body);

    function counts() {
      var c = parseLines(taChap.value, 100000, MAX_CHAPTER).length;
      var k = cleanList(taChars.value, 100000, MAX_CHARACTER, true).length;
      chapHint.textContent = 'One per line, up to ' + MAX_CHAPTERS + '. ' + c + ' now' + (c > MAX_CHAPTERS ? '; only the first ' + MAX_CHAPTERS + ' are kept.' : '.');
      charHint.textContent = 'One per line, up to ' + MAX_CHARACTERS + '. Characters in the book only: no student names. ' + k + ' now' + (k > MAX_CHARACTERS ? '; only the first ' + MAX_CHARACTERS + ' are kept.' : '.');
    }
    taChap.addEventListener('input', counts);
    taChars.addEventListener('input', counts);

    var foot = node(doc, 'div', 'ct-foot');
    var clearBtn = node(doc, 'button', 'ct-btn', 'Clear class text'); clearBtn.type = 'button';
    var end = node(doc, 'div', 'ct-end');
    var cancelBtn = node(doc, 'button', 'ct-btn', 'Cancel'); cancelBtn.type = 'button';
    var saveBtn = node(doc, 'button', 'ct-btn ct-primary', 'Save class text'); saveBtn.type = 'submit';
    end.appendChild(cancelBtn); end.appendChild(saveBtn);
    foot.appendChild(clearBtn); foot.appendChild(end);
    form.appendChild(foot);
    dlg.appendChild(form);

    function load(rec) {
      inTitle.value = rec.title;
      inAuthor.value = rec.author;
      taChap.value = rec.chapters.join('\n');
      taChars.value = rec.characters.join('\n');
      counts();
    }
    function read() {
      return clean({ title: inTitle.value, author: inAuthor.value, chapters: taChap.value, characters: taChars.value });
    }
    cancelBtn.addEventListener('click', function () { dlg.close('cancel'); });
    clearBtn.addEventListener('click', function () {
      if (!global.confirm('Clear the class text? The title stays in the shared list of book titles.')) return;
      onSave(null);
      dlg.close('clear');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      onSave(read());
      dlg.close('save');
    });
    // Tab and Shift+Tab wrap inside the dialog instead of walking out to the browser's own controls.
    dlg.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var items = Array.prototype.filter.call(dlg.querySelectorAll('input, textarea, button'), function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1], at = doc.activeElement;
      if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    });
    // A click on the backdrop (the dialog element itself) closes it like Cancel.
    dlg.addEventListener('mousedown', function (e) { if (e.target === dlg) dlg.close('cancel'); });
    return { dlg: dlg, load: load, first: inTitle };
  }

  function mountEditor(el, opts) {
    opts = opts || {};
    var doc = el.ownerDocument || global.document;
    ensureStyle(doc);
    var bar = node(doc, 'div', 'ct-bar');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Class text');
    var useBtn = node(doc, 'button', 'ct-btn ct-primary', 'Use class text'); useBtn.type = 'button'; useBtn.setAttribute('data-ct', 'use');
    var editBtn = node(doc, 'button', 'ct-btn', 'Edit class text…'); editBtn.type = 'button'; editBtn.setAttribute('data-ct', 'edit');
    var status = node(doc, 'p', 'ct-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    bar.appendChild(useBtn); bar.appendChild(editBtn); bar.appendChild(status);
    el.appendChild(bar);

    var afterSave = false;
    var built = buildDialog(doc, function (rec) {
      if (rec === null) { clear(); note('Class text cleared.'); afterSave = false; return; }
      var res = set(rec);
      if (!res.ok && !isEmpty(rec)) { note('Could not save the class text: this browser\'s storage may be full or blocked.'); afterSave = false; return; }
      note(isEmpty(rec) ? 'Class text cleared.' : 'Class text saved.');
      if (afterSave && !isEmpty(rec)) { afterSave = false; run(false); }
      afterSave = false;
    });
    doc.body.appendChild(built.dlg);

    function note(text) { status.textContent = text || ''; if (typeof opts.onNote === 'function') opts.onNote(text); }
    function refreshHint() {
      var rec = get();
      editBtn.textContent = isEmpty(rec) ? 'Set class text…' : 'Edit class text…';
      useBtn.title = isEmpty(rec) ? 'No class text yet: opens the editor' : 'Fill in empty fields from: ' + (rec.title || 'the class text');
    }
    function edit(opener) {
      built.load(get());
      if (typeof built.dlg.showModal === 'function') built.dlg.showModal(); else built.dlg.setAttribute('open', '');
      built.first.focus();
      built.dlg.addEventListener('close', function onClose() {
        built.dlg.removeEventListener('close', onClose);
        refreshHint();
        try { (opener || editBtn).focus(); } catch (e) { /* gone */ }
      });
    }
    function run(arrival) {
      var rec = get();
      if (isEmpty(rec)) {
        if (arrival) { note('No class text is set yet. Use Set class text to add it.'); return null; }
        afterSave = true;
        note('');
        edit(useBtn);
        return null;
      }
      var plan = opts.plan ? opts.plan(rec) : { fills: [], overwrites: [] };
      var res = use(rec, plan, { noOverwrite: !!arrival, confirm: opts.confirm });
      note(summary(res));
      if (typeof opts.onUsed === 'function') opts.onUsed(res, rec);
      return res;
    }
    useBtn.addEventListener('click', function () { run(false); });
    editBtn.addEventListener('click', function () { afterSave = false; edit(editBtn); });
    refreshHint();

    /** ?usetext=1 on the address: fill empty fields once, then take the parameter out. */
    function arrive() {
      var loc = global.location;
      if (!loc || typeof URLSearchParams !== 'function') return null;
      var q = new URLSearchParams(loc.search);
      if (q.get(PARAM) !== '1') return null;
      q.delete(PARAM);
      try {
        var rest = q.toString();
        global.history.replaceState(null, '', loc.pathname + (rest ? '?' + rest : '') + loc.hash);
      } catch (e) { /* a sandboxed frame: the fill still happens once for this load */ }
      return run(true);
    }

    return { use: function () { return run(false); }, edit: function () { afterSave = false; edit(editBtn); }, arrive: arrive, note: note, root: bar };
  }

  global.ClassText = {
    KEY: KEY,
    PARAM: PARAM,
    MAX_CHAPTERS: MAX_CHAPTERS,
    MAX_CHARACTERS: MAX_CHARACTERS,
    clean: clean,
    isEmpty: isEmpty,
    get: get,
    set: set,
    clear: clear,
    use: use,
    summary: summary,
    parseLines: parseLines,
    mountEditor: mountEditor
  };
})(typeof window !== 'undefined' ? window : globalThis);
