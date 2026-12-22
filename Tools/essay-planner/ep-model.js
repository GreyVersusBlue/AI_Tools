/* ep-model.js — the record, the thesis sentence and the outline of 157 Essay
   Planner (WE03, AI-456). Publishes window.EpModel. Pure: no storage, no DOM.
   Load ep-stems.js first.

   A plan record is
     { name, topic, position, reasonForm, reasons: [3 strings], thesis,
       hook: { type, text },
       bodies: [{ claim, evidence: [{ text, source }], explanation, transition, frame }],
       conclusion: { move, text } }
   with 2 to 5 body paragraphs, at most 3 pieces of evidence in each, exactly 3
   reason boxes (blank ones are skipped), a `type`, `move`, `transition` and
   `frame` that are keys or phrases from EpStems (anything else becomes the
   default or ''). The plan is the teacher's model: it holds no student name and
   no student work.

   normalize() is the one gate every record passes, from storage, a share link or
   111: unknown fields are dropped, every value becomes a string cut to its
   limit, lists are cut to their maximum and padded to their minimum.

   thesisFrom(topic, position, reasons, form) builds one sentence. The topic is a
   noun phrase ("school uniforms") and the position finishes the sentence about
   it ("should be optional"). A position that starts with a capital letter is a
   whole sentence and stands alone, and so is one that already starts with the
   topic, so nothing is said twice. A trailing . ! ? , ; : is
   dropped from each piece and a leading "because" from a reason, so a piece the
   teacher punctuated is not punctuated twice. Three forms, each grammatical with
   any words typed in a reason:
     because     "<claim> because r1, r2, and r3."          (reasons written as clauses)
     because of  "<claim> because of r1, r2, and r3."       (reasons written as noun phrases)
     list        "<claim> for three reasons: r1, r2, and r3." (either)
   One or two reasons read "because r1 and r2" and "for two reasons: r1 and r2";
   with three reasons, one that holds a comma moves the list to semicolons.

   outline(record) returns { parts, text }: the plan as ordered sentences, empty
   ones skipped, each { kind, group, label, n, sentence } with kind hook, thesis,
   claim, evidence, explanation or conclusion, and n the body paragraph's number
   (0 for the hook, thesis and conclusion). A transition is part of its claim's
   sentence. A quote frame wraps a body's first piece of evidence ("The author
   writes, "..." (source).") and opens its explanation.

   fromCer(cerRecord) maps one saved 111 paragraph to a body paragraph: claim to
   claim, evidence to evidence (three at most, source kept), reasoning to
   explanation. The counterclaim and the rebuttal stay in 111.

   SAMPLE is invented and says so in its name and its text. */
(function (global) {
  'use strict';

  var S = global.EpStems;
  var MIN_BODIES = 2, MAX_BODIES = 5, MAX_EVIDENCE = 3, MAX_REASONS = 3;
  var FORMS = ['because', 'because of', 'list'];
  var NUMBER_WORD = { 1: 'one', 2: 'two', 3: 'three' };

  function str(v, max) {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'string' && typeof v !== 'number') return '';
    return String(v).slice(0, max || 1500);
  }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function squash(t) { return String(t || '').trim().replace(/\s+/g, ' '); }
  function upperFirst(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /* After a lead-in (a transition, a stem, "because") the first letter is lowered ONLY when the first word is an
     ordinary opener on OPENERS: an article, a pronoun, a conjunction, a preposition, a plain subject such as
     "students" or "most". Anything else (a name, a place, a title, a word the list does not know) keeps what the
     teacher typed, so "Atticus defends Tom" and "Romeo acts" are never turned into "atticus" and "romeo". A title that
     begins with an article ("The Great Gatsby") is kept whole when `keep` (the topic) says it is the topic. */
  var OPENERS = ('the a an this that these those there here it its he she they them we you his her their our my your ' +
    'when if although though because since while after before as once unless until whenever wherever where whereas whether but and so yet or nor ' +
    'in on at by for with without from to of during through over under among between across near despite about against around into onto upon within ' +
    'what why how who whom whose which students student teens teenagers kids children teachers teacher schools school people parents families adults readers ' +
    'many most some all every each few several both one two three no not nobody everyone everybody someone something nothing everything anyone ' +
    'even still also then now today sometimes often never always just only more less other another such being having doing ' +
    'rest voters scores plastic cooking animals scientists citizens workers players athletes doctors studies books phones rules laws jobs games cars buses lessons summer winter screens social media using ' +
    'attendance homework recess technology exercise sleep music reading writing class classes lunch grades tests cost costs money time learning education food water health safety').split(' ');
  function lowerFirst(t, keep) {
    var m = /^([A-Za-z][A-Za-z'’-]*)(\.?)/.exec(t);
    if (!m) return t;
    var w = m[1];
    if (!/^[A-Z]/.test(w)) return t;
    if (w === 'I' || /^I['’]/.test(w)) return t;
    if (m[2]) return t;
    if (OPENERS.indexOf(w.toLowerCase()) === -1) return t;
    if (keep && isTitle(keep) && t.toLowerCase().indexOf(squash(keep).toLowerCase()) === 0) return t;
    return t.charAt(0).toLowerCase() + t.slice(1);
  }
  /* "The Great Gatsby": an article and then a capitalised word. */
  function isTitle(topic) { return /^(The|A|An)\s+[A-Z]/.test(squash(topic)); }

  function blankBody() { return { claim: '', evidence: [{ text: '', source: '' }], explanation: '', transition: '', frame: '' }; }
  function blankDoc(name) {
    return {
      name: str(name, 80) || 'New plan',
      topic: '', position: '', reasonForm: 'because', reasons: ['', '', ''], thesis: '',
      hook: { type: S.HOOKS[0].key, text: '' },
      bodies: [blankBody(), blankBody(), blankBody()],
      conclusion: { move: S.CONCLUSIONS[0].key, text: '' }
    };
  }

  function normBody(o) {
    var b = blankBody();
    if (!isObj(o)) return b;
    b.claim = str(o.claim); b.explanation = str(o.explanation);
    b.transition = S.isTransition(o.transition) ? o.transition : '';
    b.frame = S.frame(o.frame) ? o.frame : '';
    var ev = (Array.isArray(o.evidence) ? o.evidence : []).slice(0, MAX_EVIDENCE).map(function (e) {
      var out = { text: '', source: '' };
      if (isObj(e)) { out.text = str(e.text, 800); out.source = str(e.source, 200); }
      else if (typeof e === 'string') out.text = str(e, 800);
      return out;
    });
    b.evidence = ev.length ? ev : [{ text: '', source: '' }];
    return b;
  }

  function normalize(o, name) {
    var d = blankDoc(name || (isObj(o) ? o.name : ''));
    if (!isObj(o)) return d;
    d.topic = str(o.topic, 200); d.position = str(o.position, 300); d.thesis = str(o.thesis, 800);
    d.reasonForm = FORMS.indexOf(o.reasonForm) > -1 ? o.reasonForm : 'because';
    var rs = Array.isArray(o.reasons) ? o.reasons.slice(0, MAX_REASONS) : [];
    d.reasons = [0, 1, 2].map(function (i) { return str(rs[i], 200); });
    if (isObj(o.hook)) {
      d.hook.type = S.hook(o.hook.type) ? o.hook.type : S.HOOKS[0].key;
      d.hook.text = str(o.hook.text, 800);
    }
    if (Array.isArray(o.bodies)) {
      var bs = o.bodies.slice(0, MAX_BODIES).map(normBody);
      while (bs.length < MIN_BODIES) bs.push(blankBody());
      d.bodies = bs;
    }
    if (isObj(o.conclusion)) {
      d.conclusion.move = S.conclusion(o.conclusion.move) ? o.conclusion.move : S.CONCLUSIONS[0].key;
      d.conclusion.text = str(o.conclusion.text, 800);
    }
    return d;
  }

  /* True when nothing has been written (the sample bar's test). The hook type and
     the conclusion move alone do not count: every new plan has them. */
  function isEmpty(d) {
    if (!d) return true;
    if (d.topic.trim() || d.position.trim() || d.thesis.trim() || d.hook.text.trim() || d.conclusion.text.trim()) return false;
    if (d.reasons.some(function (r) { return r.trim(); })) return false;
    return d.bodies.every(function (b) {
      return !b.claim.trim() && !b.explanation.trim() && !b.transition && b.evidence.every(function (e) { return !e.text.trim() && !e.source.trim(); });
    });
  }

  /* ---------- the thesis sentence ---------- */
  function cleanPiece(t) {
    return squash(t).replace(/[\s.!?,;:]+$/, '');
  }
  function stripArticle(t) { return t.replace(/^(the|a|an)\s+/i, ''); }

  var SUBJECTS = ['i', 'we', 'you', 'they', 'it', 'he', 'she', 'students', 'schools', 'people', 'everyone', 'kids', 'teachers', 'parents', 'teens',
    'all', 'every', 'our', 'the', 'a', 'an', 'most', 'many', 'some', 'each', 'both', 'my', 'your', 'their', 'this', 'these', 'those', 'no', 'one'];
  /* A position that starts with one of these is a verb phrase ("should be limited"), never a whole sentence, even with a capital. */
  var VERB_STARTS = ['should', 'must', 'can', 'could', 'would', 'will', 'shall', 'may', 'might', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'to', 'has', 'have', 'had', 'do', 'does', 'did', 'need', 'needs', 'ought'];
  var QUESTION_STARTS = ['should', 'is', 'are', 'do', 'does', 'did', 'can', 'could', 'will', 'would', 'what', 'why', 'how', 'who', 'which', 'when', 'where', 'was', 'were'];
  /* A topic that is a question ("Should phones be banned?") cannot have a position joined to it. */
  function topicIsQuestion(topic) {
    var t = squash(topic);
    if (/\?$/.test(t)) return true;
    var w = (/^[A-Za-z']+/.exec(t) || [''])[0].toLowerCase();
    return QUESTION_STARTS.indexOf(w) > -1 && t.split(' ').length > 1;
  }
  function firstWord(t) { return (/^[A-Za-z'’-]+/.exec(t) || [''])[0].toLowerCase(); }
  function claimFrom(topic, position) {
    var T = cleanPiece(topic), P = cleanPiece(position);
    if (!P) return '';
    var fw = firstWord(P);
    var verb = VERB_STARTS.indexOf(fw) > -1;
    if (!T) return verb ? '' : upperFirst(P);
    var whole = !verb && /^[A-Z]/.test(P);
    if (!verb && !whole && fw && (SUBJECTS.indexOf(fw) > -1 || T.toLowerCase().split(/\s+/).indexOf(fw) > -1)) whole = true;
    if (!verb && !whole && stripArticle(P).toLowerCase().indexOf(stripArticle(T).toLowerCase()) === 0) whole = true;
    if (whole) return upperFirst(P);
    if (topicIsQuestion(T)) return '';
    return upperFirst(T) + ' ' + (verb ? P.charAt(0).toLowerCase() + P.slice(1) : P);
  }
  function reasonList(reasons, form, keep) {
    var raw = (Array.isArray(reasons) ? reasons : []).map(function (r) { return cleanPiece(r).replace(/^because(?!\s+of\b)\s+/i, ''); }).filter(Boolean).slice(0, MAX_REASONS);
    var ofs = raw.filter(function (t) { return /^because of\s+/i.test(t); }).length;
    var f = form;
    if (f === 'because' && raw.length && ofs === raw.length) f = 'because of';
    return { form: f, list: raw.map(function (t) { return lowerFirst(t.replace(/^because of\s+/i, ''), keep); }) };
  }
  function joinReasons(rs) {
    var semi = rs.some(function (r) { return /[,;]/.test(r); });
    if (rs.length === 1) return rs[0];
    if (rs.length === 2) return rs[0] + ' and ' + rs[1];
    return rs[0] + (semi ? '; ' : ', ') + rs[1] + (semi ? '; and ' : ', and ') + rs[2];
  }
  function thesisFrom(topic, position, reasons, form) {
    var claim = claimFrom(topic, position);
    if (!claim) return '';
    var r = reasonList(reasons, FORMS.indexOf(form) > -1 ? form : 'because', topic);
    var rs = r.list;
    if (!rs.length) return claim + '.';
    var tail;
    if (r.form === 'list') tail = (rs.length === 1 ? ' for this reason: ' : ' for ' + NUMBER_WORD[rs.length] + ' reasons: ') + joinReasons(rs);
    else tail = ' ' + r.form + ' ' + joinReasons(rs);
    return claim + tail + '.';
  }
  /* The sentence the outline shows: the hand-written one if there is one. */
  function thesisText(d) {
    var t = squash(d.thesis);
    if (t) return /[.!?]["'”’)\]]*$/.test(t) ? t : t + '.';
    return thesisFrom(d.topic, d.position, d.reasons, d.reasonForm);
  }

  /* ---------- sentences ---------- */
  function endMark(s) { return /[.!?]["'”’)\]]*$/.test(s) ? s : s + '.'; }

  /* A lead-in (a transition or a stem without its " ...") and then the writer's text. */
  function sentence(lead, text, source, keep) {
    var t = squash(text);
    if (!t) return '';
    var l = squash(str(lead).replace(/\s*\.\.\.\s*$/, ''));
    var s = l ? l + ' ' + lowerFirst(t, keep) : upperFirst(t);
    var src = squash(source);
    if (src) {
      var end = /([.!?])$/.exec(s);
      s = (end ? s.slice(0, -1) : s) + ' (' + src + ')' + (end ? end[1] : '.');
    }
    return endMark(s);
  }
  /* The first piece of evidence in a quote frame: introduce, quote, cite. */
  function quoted(frame, text, source) {
    var q = squash(text);
    if (/^["“].*["”][.,;:]?$/.test(q)) q = q.replace(/^["“]/, '').replace(/["”][.,;:]?$/, '');
    q = q.replace(/[\s.,;:]+$/, '').replace(/["“”]/g, "'");
    if (!q) return '';
    var src = squash(source);
    var marked = /[!?]'?$/.test(q);
    if (/\bthat$/.test(frame.introduce)) q = lowerFirst(q);
    var out = frame.introduce + ' "' + (src || marked ? q : q + '.') + '"';
    if (src) out += ' (' + src + ').';
    return out;
  }

  function outline(rec) {
    var d = normalize(rec, rec && rec.name);
    var parts = [];
    function add(kind, n, label, s) {
      if (!s) return;
      parts.push({ kind: kind, group: S.KIND_GROUP[kind], label: label, n: n, sentence: s });
    }
    var hook = squash(d.hook.text);
    add('hook', 0, 'Hook', hook ? endMark(hook) : '');
    add('thesis', 0, 'Thesis', thesisText(d));
    d.bodies.forEach(function (b, bi) {
      var n = bi + 1, tag = 'Body ' + n + ' ';
      add('claim', n, tag + 'claim', sentence(b.transition, b.claim, '', d.topic));
      var fr = S.frame(b.frame);
      var filled = b.evidence.filter(function (e) { return e.text.trim(); });
      filled.forEach(function (e, i) {
        var s = i === 0 && fr ? quoted(fr, e.text, e.source) : sentence('', e.text, e.source, d.topic);
        add('evidence', n, tag + 'evidence' + (filled.length > 1 ? ' ' + (i + 1) : ''), s);
      });
      add('explanation', n, tag + 'explanation', sentence(fr && filled.length ? fr.explain : '', b.explanation, '', d.topic));
    });
    var c = S.conclusion(d.conclusion.move);
    add('conclusion', 0, 'Conclusion', sentence(c ? c.stem : '', d.conclusion.text, '', d.topic));
    return { parts: parts, text: parts.map(function (p) { return p.sentence; }).join(' ') };
  }

  /* ---------- 111 -> a body paragraph ---------- */
  function fromCer(cer) {
    var b = blankBody();
    if (!isObj(cer)) return b;
    b.claim = str(cer.claim);
    b.explanation = str(cer.reasoning);
    var ev = (Array.isArray(cer.evidence) ? cer.evidence : []).slice(0, MAX_EVIDENCE).map(function (e) {
      return isObj(e) ? { text: str(e.text, 800), source: str(e.source, 200) } : { text: typeof e === 'string' ? str(e, 800) : '', source: '' };
    });
    if (ev.length) b.evidence = ev;
    return normBody(b);
  }
  /* Adds a body paragraph; returns { doc, added } with added false (and doc unchanged) at five. */
  function addBody(doc, body) {
    if (doc.bodies.length >= MAX_BODIES) return { doc: doc, added: false };
    doc.bodies.push(normBody(body));
    return { doc: doc, added: true };
  }

  var SAMPLE = {
    name: 'Sample: a longer recess (made up)',
    topic: 'A longer recess', position: 'would help students at our school', reasonForm: 'because',
    reasons: ['students need time to move', 'a break helps them rest', 'they pay better attention afterward'],
    thesis: '',
    hook: { type: 'question', text: 'What would you do with ten more minutes of recess every day?' },
    bodies: [
      { claim: 'Students need time to move around.', transition: 'First,', frame: '',
        evidence: [{ text: 'In a made-up survey of 100 students, 70 said they feel stiff after sitting all morning.', source: 'a made-up survey' }],
        explanation: 'Moving helps students feel awake and ready to sit down again.' },
      { claim: 'Students also need time to rest.', transition: 'Next,', frame: 'according',
        evidence: [{ text: 'a short break lets the mind rest', source: 'a made-up article, page 3' }],
        explanation: 'rest helps students focus on the next class.' },
      { claim: 'Students pay better attention after a break.', transition: 'Finally,', frame: '',
        evidence: [{ text: 'In a made-up survey of teachers, most said class goes more smoothly after recess.', source: '' }],
        explanation: 'A calmer class means more time for learning.' }
    ],
    conclusion: { move: 'summarize', text: 'a longer recess gives students time to move, to rest, and to focus.' }
  };

  global.EpModel = {
    MIN_BODIES: MIN_BODIES, MAX_BODIES: MAX_BODIES, MAX_EVIDENCE: MAX_EVIDENCE, MAX_REASONS: MAX_REASONS, FORMS: FORMS,
    blankDoc: blankDoc, blankBody: blankBody, normalize: normalize, isEmpty: isEmpty,
    thesisFrom: thesisFrom, topicIsQuestion: topicIsQuestion, thesisText: thesisText, sentence: sentence, outline: outline,
    fromCer: fromCer, addBody: addBody,
    sample: function () { return normalize(JSON.parse(JSON.stringify(SAMPLE)), SAMPLE.name); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
