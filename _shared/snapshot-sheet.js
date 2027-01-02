/* snapshot-sheet.js — SnapshotSheet: the printed page of the Student snapshot (WG01, WG26), one for every tool that prints one.
   006's card prints it for the student it shows, with what the teacher ticked; 153 prints a set, one for each booked slot, with nothing
   ticked. What may stand on it is decided in Tools/class-roster-hub/snapshot-view.js (audience 'print') over StudentSnapshot's
   readers; here is only how it is read, headed, sized and laid out. Styles: _shared/snapshot-sheet.css (the sheet is
   #snapPrintArea or .snap-one, with .snap-sheet).

     KEYS                                    every stored key the page or a reader opens: a change in one of them can change a sheet
     SETTINGS_KEY, projector(read)           Command Center's projector switch: while it is on, no tool shows whose record holds something back
     readKey(key)                            the stored value parsed, or null
     read({ who, kind, today, read, include }) -> { res, today, range, kind }
                                             what may print of one student: who = { id, name, preferred, rosterName }, kind '30d' | 'year' |
                                             'all', include = the ticks ({} or left out: none). It always asks WITH include, so a contact or
                                             a held record nobody ticked is never in it
     build(area, who, data, said)            the page into `area` (emptied first), at the size that fits -> { font, t, multi }. `area` must be in
                                             the document, not inside anything hidden. said: print what was said in the ticked contacts
     state(data)                             'nothing' (the sheet says that nothing was found), 'held' (attendance or missing work leaves
                                             something out, and says so) or 'ready'. Contacts nobody ticked are no reason for 'held': their
                                             line stands on every ordinary child's sheet

   Pure of storage writes; text only through textContent. */
(function (root) {
  'use strict';

  var SETTINGS_KEY = 'gvb-command-center:settings';
  var KEYS = [SETTINGS_KEY, 'alc_v1', 'mwt_v1', 'pcl_entries_v1', 'pcl_idnames_v1', 'crh_flags_v1', 'np_rosters', 'np_ticks_off', 'crh_students_v1', 'crh_archived_students', 'crh_archive_v1',
    'behavior-points-tracker-sections', 'hall-pass-log-sections', 'sslt_sections_v1', 'gvb-certificate-maker:awards', 'fsat_tracker_v1', 'lsct_sections_v1'];
  var MAX_T = 40;

  function readKey(key) {
    try { var raw = root.localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function projector(read) { var st = (read || readKey)(SETTINGS_KEY); return !!st && typeof st === 'object' && st.projector === true; }

  function read(o) {
    var range = root.StudentSnapshot.rangeFor(o.kind, o.today);
    var ctx = { read: o.read || readKey, today: o.today, range: range, include: o.include || {},
      maxRows: { attendance: MAX_T, contacts: Math.round(MAX_T * 0.5) } };   // a page with room shows more rows
    return { res: root.StudentSnapshot.collect(ctx, { id: o.who.id, name: o.who.name, preferred: o.who.preferred, rosterName: o.who.rosterName }), today: o.today, range: range, kind: o.kind };
  }
  /* The model of the sheet with the row caps at level t (attendance t rows, missing work 0.8 t, contacts 0.5 t: 10, 8, 5 at t = 10). */
  function modelAt(data, t, said) {
    return root.SnapshotView.model(data.res, { audience: 'print', today: data.today, rangeKind: data.kind, rangeFrom: data.range && data.range.from, printOutcomes: said === true,
      caps: { attendance: t, missing: Math.max(1, Math.round(t * 0.8)), contacts: Math.max(1, Math.round(t * 0.5)) } });
  }
  function state(data) {
    var m = modelAt(data, 10, false);
    if (m.nothing || m.sections.every(function (s) { return s.none && !s.notComplete; })) return 'nothing';
    return m.sections.some(function (s) { return s.notComplete && s.source !== 'contacts'; }) ? 'held' : 'ready';
  }

  function build(area, who, data, said) {
    var document = area.ownerDocument, full = function (iso) { return root.SnapshotView.formatDate(iso, '1900-01-01'); };
    var rangeWords = data.kind === 'all' ? 'All dates' : (data.kind === 'year' ? 'This school year' : 'Last 30 days') +
      (data.range && data.range.from ? ' (' + full(data.range.from) + ' to ' + full(data.range.to) + ')' : '');
    function draw(t, multi, bare) {      // bare: without what is ticked in the fold
      var m = modelAt(data, t, said);
      if (bare) m.sections = m.sections.filter(function (s) { return !root.SnapshotTools.owns(s.source); });
      area.textContent = '';
      var head = document.createElement('div');
      var h = document.createElement('h2'); h.textContent = who.name; head.appendChild(h);
      var sub = document.createElement('p'); sub.className = 'p-sub';
      sub.textContent = [who.rosterName, rangeWords, 'Printed ' + full(data.today)].join(' · ');
      head.appendChild(sub);
      var box = document.createElement('div');
      root.SnapshotView.render(document, box, m, 'print');
      if (multi) {   // more than a page even at the smallest type and the fewest rows: the child's name and the dates head every page
        var tb = document.createElement('table'); tb.className = 'snap-wrap';
        var th = document.createElement('thead'), tr1 = document.createElement('tr'), td1 = document.createElement('td');
        td1.appendChild(head); tr1.appendChild(td1); th.appendChild(tr1); tb.appendChild(th);
        var bd = document.createElement('tbody'), tr2 = document.createElement('tr'), td2 = document.createElement('td');
        td2.appendChild(box); tr2.appendChild(td2); bd.appendChild(tr2); tb.appendChild(bd);
        area.appendChild(tb);
      } else { area.appendChild(head); area.appendChild(box); }
      return m;
    }
    return fit(area, draw);
  }
  /* The type and the rows of the sheet. Largest of 12, 11.5 ... 9 pt at which the usual rows (10, 8 and 5) fit one letter page
     (10 in of height, 6% spare); if even 9 pt does not fit, the caps come down together until it does; if the page has room,
     the caps go up until it is full. Under it all at 9 pt and one row per table, the sheet is more than a page and
     the child's name and the dates head each page. Never under 9 pt.
     What is ticked in the fold takes no row from the rest: that is fitted alone, then the type goes down, then there is a second page. */
  function fit(area, draw) {
    var st = area.style, sizes = [12, 11.5, 11, 10.5, 10, 9.5, 9], limit = 0.94 * 10 * 96, font = 9, t = 10, i, fits = false, multi = false;
    var more = draw(10).sections.some(function (s) { return root.SnapshotTools.owns(s.source); });
    var tmp = { display: 'block', position: 'absolute', visibility: 'hidden', left: '0', top: '0', width: '7.5in' };
    Object.keys(tmp).forEach(function (k) { st.setProperty(k, tmp[k]); });
    function tryIt(tt, f, all) { draw(tt, false, more && !all); st.setProperty('font-size', f + 'pt'); return area.offsetHeight <= limit; }
    for (i = 0; i < sizes.length && !fits; i++) if (tryIt(10, sizes[i])) { fits = true; font = sizes[i]; }
    if (!fits) {
      for (t = 9; t >= 1 && !fits; t--) if (tryIt(t, 9)) fits = true;
      t = fits ? t + 1 : 1;
    } else {
      var best = 10;
      for (t = 11; t <= MAX_T; t++) { if (!tryIt(t, font)) break; best = t; }
      t = best;
    }
    if (more && fits) {
      var f = sizes.filter(function (s) { return s <= font && tryIt(t, s, true); })[0];
      if (f) font = f; else fits = false;
    }
    if (!fits) multi = true;
    draw(t, multi);
    Object.keys(tmp).forEach(function (k) { st.removeProperty(k); });
    st.setProperty('font-size', font + 'pt');
    return { font: font, t: t, multi: multi };
  }

  root.SnapshotSheet = { KEYS: KEYS, SETTINGS_KEY: SETTINGS_KEY, readKey: readKey, projector: projector, read: read, state: state, build: build };
})(typeof window !== 'undefined' ? window : globalThis);
