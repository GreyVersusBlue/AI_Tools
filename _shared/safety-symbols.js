/* safety-symbols.js — the lab hazard symbols, drawn once. `window.SafetySymbols`.

   Improvement list S23 (2026-12-05). These ten symbols were an inline array,
   `SYMBOLS`, in 074 (Science Safety Label Maker), shared with nobody. 065
   (Lab Report Template Builder) needed the same pictures for its Safety
   section, so the array moved here verbatim (same keys, names, colours and
   paths) and both pages read it. S25 adds the GHS pictograms here; a page
   that wants a hazard picture reads it from this file and does not draw its
   own.

   Each entry is { key, name, color, path }:
     key    stable id, stored in saved labels (074's `sslm_queue_v1`) and in
            065's `safety: [{ key, text }]`. Never rename one: a saved label
            or template names it.
     name   the words printed beside the picture.
     color  a CSS colour for the symbol (it is drawn in currentColor). Seven
            are ink-paper tokens. Three are custom properties the page
            defines itself: --sym-corrosive, --sym-biohazard and
            --sym-electrical (074 has the light and dark values and the
            reasoning in its <style>; a page that only prints on paper, such
            as 065, sets the light three). A page that leaves them undefined
            draws those three in the inherited text colour.
     path   the SVG body, on a 32 x 32 viewBox. Constant markup: nothing a
            teacher typed or a link carried is ever in it.
   `none` ("Equipment (no symbol)") is the plain box 074 prints on an
   equipment label; it is in `list` but not in `hazards()`.

   API (plain functions, no storage, no DOM unless named):
     SafetySymbols.list           the ten entries, in 074's order
     SafetySymbols.hazards()      the nine that are hazards (list less `none`)
     SafetySymbols.byKey(key)     the entry, or null for a key it does not know
     SafetySymbols.svg(key)       the symbol as an SVG string, or '' for an
                                  unknown key (so a key from a link can only
                                  ever produce one of these ten pictures)
     SafetySymbols.node(key, doc) the same as an <svg> element in `doc`
                                  (default `document`), or null; for a page
                                  that builds with elements, not markup

   Its test is `npm run test:safety-symbols` (pure Node). Plain global script;
   see state-link.js for why not an ES module. */
(function (root) {
  'use strict';

  var LIST = [
    { key: 'flammable', name: 'Flammable', color: 'var(--err)', path: '<path d="M16 4c-3 6-9 8-9 15a9 9 0 0018 0c0-5-3-6-3-10-2 3-3 4-3 6a3 3 0 01-6 0c0-4 2-6 3-11z" fill="currentColor"/>' },
    { key: 'corrosive', name: 'Corrosive', color: 'var(--sym-corrosive)', path: '<path d="M8 6h6l-1 8h-4z" fill="currentColor"/><path d="M6 22c0-3 2-5 2-5h4c0 0 2 2 2 5a4 4 0 01-8 0z" fill="currentColor"/><path d="M18 10h8v3l-2 12h-4l-2-12z" fill="currentColor" opacity=".7"/>' },
    { key: 'toxic', name: 'Toxic / Poison', color: 'var(--ink)', path: '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 12a5 5 0 0010 0M11 20a5 5 0 0010 0" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="2" fill="currentColor"/>' },
    { key: 'biohazard', name: 'Biohazard', color: 'var(--sym-biohazard)', path: '<circle cx="16" cy="9" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="20" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="22" cy="20" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="2" fill="currentColor"/>' },
    { key: 'electrical', name: 'Electrical Hazard', color: 'var(--sym-electrical)', path: '<path d="M18 4L8 18h6l-2 10 12-16h-7z" fill="currentColor"/>' },
    { key: 'sharp', name: 'Sharp Objects', color: 'var(--muted)', path: '<path d="M8 24l14-14 3 3-14 14z" fill="currentColor"/><path d="M8 24l-2 4 4-2z" fill="currentColor"/>' },
    { key: 'eyeprotect', name: 'Eye Protection', color: 'var(--accent-2)', path: '<ellipse cx="11" cy="16" rx="5" ry="4" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="21" cy="16" rx="5" ry="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16h0" stroke="currentColor" stroke-width="2"/>' },
    { key: 'hot', name: 'Hot Surface', color: 'var(--err)', path: '<path d="M12 6c-1 3 1 4 1 6a3 3 0 006 0c0-1-1-2-1-3 1 1 3 3 3 6a5 5 0 01-10 0c0-3 1-6 1-9z" fill="none" stroke="currentColor" stroke-width="2"/>' },
    { key: 'fragile', name: 'Fragile', color: 'var(--accent-2)', path: '<path d="M11 5h10l-1 10a4 4 0 01-8 0z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 15v6M12 26h8" stroke="currentColor" stroke-width="2"/>' },
    { key: 'none', name: 'Equipment (no symbol)', color: 'var(--muted)', path: '<rect x="7" y="9" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>' }
  ];

  function byKey(key) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].key === key) return LIST[i];
    return null;
  }

  function hazards() {
    return LIST.filter(function (s) { return s.key !== 'none'; });
  }

  function svg(key) {
    var s = byKey(key);
    if (!s) return '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true" focusable="false" style="color:' +
      s.color + '">' + s.path + '</svg>';
  }

  function node(key, doc) {
    var markup = svg(key);
    if (!markup) return null;
    var d = doc || root.document;
    if (!d || typeof root.DOMParser !== 'function') return null;
    var parsed = new root.DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
    return d.importNode(parsed, true);
  }

  root.SafetySymbols = {
    list: LIST,
    hazards: hazards,
    byKey: byKey,
    svg: svg,
    node: node
  };
})(typeof window !== 'undefined' ? window : globalThis);
