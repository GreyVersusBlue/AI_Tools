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

   S25 (2026-12-05) added twelve more, in their own arrays so that `list` and
   `hazards()` are what they were and 065's Safety card and 013's rule picker
   are unchanged: `ghs`, the nine GHS pictograms (keys ghs01..ghs09), and
   `equipment`, three signs (eyewash, extinguisher, firstaid). Those twelve
   have literal colours (a standard sign is not themed) and two more fields,
   `short` (what the picture is: "Skull and crossbones") and `meaning` (one
   plain line, for 074's Hazard cards and printed legend). `all` is the 22.
   They are for classroom labelling, which `NOTE` says in words a page shows.

   API (plain functions, no storage, no DOM unless named):
     SafetySymbols.list           the ten S23 entries, in 074's order
     SafetySymbols.ghs            the nine GHS pictograms
     SafetySymbols.equipment      the three equipment signs
     SafetySymbols.all            all 22: list, then ghs, then equipment
     SafetySymbols.groups()       074's picker groups, a fresh copy each call:
                                  [{ id, name, keys }] for "Chemical hazards
                                  (GHS)", "Other hazards" and "Equipment and
                                  first aid" (`none` and the three signs)
     SafetySymbols.NOTE           the classroom-labelling sentence
     SafetySymbols.hazards()      the nine that are hazards (list less `none`)
     SafetySymbols.byKey(key)     the entry among all 22, or null for a key it
                                  does not know
     SafetySymbols.svg(key)       the symbol as an SVG string, or '' for an
                                  unknown key (so a key from a link can only
                                  ever produce one of these 22 pictures)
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

  /* S25: the nine GHS chemical pictograms. Each is a red-bordered diamond on
     white with a black symbol, drawn here from the published description (the
     UN GHS, Annex 3) and not traced from anyone's artwork. A pictogram is a
     fixed standard, so the colours are literal and do not follow the theme;
     the shape, not the colour, is what tells them apart. `meaning` is the
     plain-language line the Hazard cards and the printed legend show, and
     `short` names the picture itself.
     GHS01 (AI-320) follows the composition of the official UNECE artwork:
     a small bomb just left of centre, cracked along a zigzag with its upper
     right broken open, long thin rays fanning out mostly up and to the
     right, a shorter fan to the left, and twelve small jagged fragments
     among them. Its outlines are drawn here (wedges and one fragment shape,
     turned), sized to the original's proportions, and not copied. */
  var DIAMOND = '<path d="M16 1l15 15-15 15L1 16z" fill="#fff" stroke="#c8102e" stroke-width="2.4"/>';
  var GHS = [
    { key: 'ghs01', name: 'Explosive (GHS01)', short: 'Exploding bomb', color: '#111', meaning: 'Explosive: can blow up when heated, struck or set off.',
      path: DIAMOND + '<path d="M11.98 16.27L12.68 16.27L13.38 15.97L13.99 16.67L14.63 16.15L15.18 16.76L15.79 16.34L16.3 16.4A2.19 2.19 0 0 1 11.98 16.27zM11.98 15.67A2.19 2.19 0 0 1 15.18 13.84L14.69 14.45L15.27 14.3L14.24 15.06L13.75 14.75L13.29 15.45zM15.45 14.28L18.07 6.91L17.64 6.77L15.39 14.26zM15.62 14.33L16.52 9.11L16.34 9.08L15.59 14.32zM15.77 14.39L17.71 10.29L17.52 10.21L15.74 14.38zM15.93 14.56L21.18 9.22L20.92 8.97L15.89 14.52zM16.08 14.87L21.15 11.68L20.95 11.38L16.04 14.82zM16.22 15.13L19.35 13.83L19.28 13.67L16.21 15.1zM16.22 15.33L25.25 13.27L25.19 13.01L16.21 15.27zM16.22 15.57L26.52 14.4L26.47 14.01L16.21 15.51zM16.21 16.29L25.22 16.65L25.22 16.5L16.21 16.26zM16.21 16.67L20.09 17.71L20.19 17.27L16.22 16.61zM15.99 16.96L18.71 19.3L18.83 19.15L16.01 16.93zM15.84 17.14L17.97 19.12L18.05 19.03L15.86 17.11zM12.32 16.11L7.42 15.83L7.42 15.99L12.32 16.14zM12.32 16.41L5.61 17.31L5.64 17.49L12.32 16.44zM12.38 16.66L7.38 17.86L7.41 17.98L12.38 16.68zM12.56 17.02L9.79 18.46L9.86 18.59L12.57 17.05zM12.79 17.26L9.63 19.91L9.77 20.07L12.83 17.3zM12.5 15.65L10.26 15.38L10.24 15.53L12.5 15.68zM12.63 15.29L11.62 14.52L11.55 14.62L12.61 15.31zM12.44 15.92L9.04 15.54L9.03 15.67L12.44 15.95zM12.44 16.26L8.12 16.65L8.13 16.75L12.44 16.29zM12.5 16.81L9.02 17.8L9.05 17.91L12.51 16.84zM15.7 10.16L15.51 10.22L15.38 10.29L15.18 10.11L15.03 10.06L15.12 9.8L15.24 9.71L15.45 9.84L15.73 9.73zM17.65 11.7L17.57 11.55L17.37 11.61L17.52 11.41L17.43 11.29L17.6 11.29L17.69 11.27L17.72 11.41L17.78 11.5zM22.78 11.99L22.81 11.69L22.51 11.41L23.04 11.34L23.16 10.84L23.33 11.43L23.81 11.42L23.31 11.75L23.46 12.32zM20.73 13.45L20.61 13.43L20.48 13.48L20.42 13.27L20.4 13.21L20.53 13.12L20.61 12.97L20.69 13.21L20.95 13.22zM19.32 16.04L19.66 15.86L19.55 15.43L19.95 15.77L20.28 15.52L20.17 15.96L20.51 16.25L19.91 16.13L19.73 16.48zM17.81 17.22L17.98 17.26L18.17 17.2L18.25 17.51L18.26 17.6L18.06 17.72L17.94 17.93L17.85 17.57L17.48 17.54zM17.35 13.28L17.31 13.62L17.54 13.7L17.3 13.89L17.27 14.02L17.04 13.97L16.95 13.87L17.01 13.68L16.94 13.47zM10.37 16.55L10.28 16.4L10.18 16.3L10.31 16.11L10.28 15.92L10.5 16.08L10.75 15.95L10.54 16.26L10.74 16.47zM8.45 16.61L8.55 16.57L8.61 16.52L8.73 16.6L8.81 16.61L8.78 16.76L8.73 16.82L8.6 16.76L8.46 16.84zM10.27 17.69L10.19 17.73L10.13 17.77L10.03 17.71L9.96 17.7L9.97 17.58L10.02 17.52L10.13 17.56L10.24 17.49zM8.5 18.92L8.61 18.76L8.58 18.62L8.81 18.58L8.88 18.58L8.99 18.72L9.06 18.83L8.88 18.92L8.78 19.04zM12.13 18.11L12.24 18.22L12.34 18.27L12.27 18.45L12.33 18.6L12.12 18.51L11.95 18.67L12.05 18.37L11.85 18.25z" fill="#111"/>' },
    { key: 'ghs02', name: 'Flammable (GHS02)', short: 'Flame', color: '#111', meaning: 'Flammable: catches fire easily.',
      path: DIAMOND + '<path d="M16 8c-1.5 3-5 4.3-5 8.6a5 5 0 0010 0c0-2.6-1.7-3.3-1.7-5.5-1 1.6-1.6 2.2-1.6 3.4a1.7 1.7 0 01-3.4 0c0-2.2 1-3.3 1.7-6.5z" fill="#111"/>' },
    { key: 'ghs03', name: 'Oxidizer (GHS03)', short: 'Flame over circle', color: '#111', meaning: 'Oxidizer: makes a fire burn hotter and harder to put out.',
      path: DIAMOND + '<path d="M16 6.5c-1.1 2.2-3.7 3.2-3.7 6.3a3.7 3.7 0 007.4 0c0-1.9-1.2-2.4-1.2-4-.8 1.2-1.2 1.6-1.2 2.5a1.2 1.2 0 01-2.5 0c0-1.6.7-2.4 1.2-4.8z" fill="#111"/><circle cx="16" cy="20.6" r="3.5" fill="none" stroke="#111" stroke-width="1.9"/>' },
    { key: 'ghs04', name: 'Gas under pressure (GHS04)', short: 'Gas cylinder', color: '#111', meaning: 'Gas under pressure: the container may burst if heated, and a very cold gas can burn skin.',
      path: DIAMOND + '<g transform="rotate(-25 16 17)"><rect x="8.6" y="14.3" width="13.4" height="5.6" rx="2.8" fill="#111"/><rect x="21.6" y="15.8" width="2.8" height="2.6" fill="#111"/></g>' },
    { key: 'ghs05', name: 'Corrosive (GHS05)', short: 'Corrosion', color: '#111', meaning: 'Corrosive: burns skin and eyes, and eats away metal.',
      path: DIAMOND + '<path d="M10.8 9.2l3 2.6M21.2 9.2l-3 2.6" fill="none" stroke="#111" stroke-width="2.8" stroke-linecap="round"/><path d="M13.4 13.4c.7 1.2 1.1 1.7 1.1 2.4a1.1 1.1 0 01-2.2 0c0-.7.4-1.2 1.1-2.4zM18.6 13.4c.7 1.2 1.1 1.7 1.1 2.4a1.1 1.1 0 01-2.2 0c0-.7.4-1.2 1.1-2.4z" fill="#111"/><path d="M9.8 22.4v-3.8l1.5 1 1.5-1.5 1.5 1.2 1.4-1v4.1z" fill="#111"/><path d="M17.2 22.4v-2.4h5.4v2.4z" fill="#111"/><path d="M17.6 20v-2.2M19 20v-2.7M20.4 20v-2.7M21.8 20v-2.2" stroke="#111" stroke-width="1.1" stroke-linecap="round"/>' },
    { key: 'ghs06', name: 'Acute toxicity (GHS06)', short: 'Skull and crossbones', color: '#111', meaning: 'Acutely toxic: can kill or seriously poison, even in a small amount.',
      path: DIAMOND + '<path d="M11.2 17.6l9.6 5.4M20.8 17.6l-9.6 5.4" stroke="#111" stroke-width="2" stroke-linecap="round"/><circle cx="11" cy="17.4" r="1.1" fill="#111"/><circle cx="21" cy="17.4" r="1.1" fill="#111"/><circle cx="11" cy="23.2" r="1.1" fill="#111"/><circle cx="21" cy="23.2" r="1.1" fill="#111"/><path d="M16 7.4c-3.2 0-5.4 2.2-5.4 5 0 1.6.8 2.8 1.9 3.5V18h7v-2.1c1.1-.7 1.9-1.9 1.9-3.5 0-2.8-2.2-5-5.4-5z" fill="#111"/><circle cx="13.9" cy="12.6" r="1.3" fill="#fff"/><circle cx="18.1" cy="12.6" r="1.3" fill="#fff"/><path d="M16 14.2l.8 1.4h-1.6z" fill="#fff"/>' },
    { key: 'ghs07', name: 'Irritant / harmful (GHS07)', short: 'Exclamation mark', color: '#111', meaning: 'Irritant or harmful: can irritate skin, eyes or breathing, cause an allergic skin reaction, or cause harm if swallowed.',
      path: DIAMOND + '<rect x="14.7" y="8" width="2.6" height="10" rx="1.2" fill="#111"/><circle cx="16" cy="21.8" r="1.7" fill="#111"/>' },
    { key: 'ghs08', name: 'Health hazard (GHS08)', short: 'Health hazard', color: '#111', meaning: 'Serious health hazard: can cause long-term harm, such as cancer, breathing damage or harm to an unborn baby.',
      path: DIAMOND + '<circle cx="16" cy="9.6" r="2.6" fill="#111"/><path d="M10.5 23c0-5.3 2.4-9 5.5-9s5.5 3.7 5.5 9z" fill="#111"/><path d="M16 15.5L16.48 17.45L18.19 16.41L17.15 18.12L19.1 18.6L17.15 19.08L18.19 20.79L16.48 19.75L16 21.7L15.52 19.75L13.81 20.79L14.85 19.08L12.9 18.6L14.85 18.12L13.81 16.41L15.52 17.45z" fill="#fff"/>' },
    { key: 'ghs09', name: 'Environmental hazard (GHS09)', short: 'Environment', color: '#111', meaning: 'Environmental hazard: harmful to fish and other life in water.',
      path: DIAMOND + '<path d="M9.6 22.6h13M11.6 22.6V10.8M11.6 14.6l-2.2-2.2M11.6 13.4l2.1-2.4M11.6 17.4l2.4-1.6" fill="none" stroke="#111" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="18.2" cy="19.8" rx="3.3" ry="1.7" fill="#111"/><path d="M21.2 19.8l2.3-1.4v2.8z" fill="#111"/><path d="M16.5 19.2l.9.9m0-.9l-.9.9" stroke="#fff" stroke-width=".6"/>' }
  ];

  /* S25: three equipment signs in the ISO 7010 style (a green square for a
     safe-condition sign, a red one for fire equipment, a white symbol), drawn
     here and not copied from any sign. Literal colours, as for GHS. */
  var EQUIPMENT = [
    { key: 'eyewash', name: 'Eyewash station', short: 'Eyewash', color: '#fff', meaning: 'Eyewash station: if anything gets in your eyes, rinse them here for at least 15 minutes.',
      path: '<rect x="2" y="2" width="28" height="28" rx="3" fill="#11713f"/><path d="M7 13.5c2.6-3.4 5.6-5 9-5s6.4 1.6 9 5c-2.6 3.4-5.6 5-9 5s-6.4-1.6-9-5z" fill="#fff"/><circle cx="16" cy="13.5" r="2.6" fill="#11713f"/><path d="M10.5 27c.3-3 1.6-5 3.7-6.6M21.5 27c-.3-3-1.6-5-3.7-6.6M16 27v-5.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' },
    { key: 'extinguisher', name: 'Fire extinguisher', short: 'Fire extinguisher', color: '#fff', meaning: 'Fire extinguisher: this is where the extinguisher is kept.',
      path: '<rect x="2" y="2" width="28" height="28" rx="3" fill="#c8102e"/><rect x="11.5" y="11.5" width="7" height="15" rx="2.6" fill="#fff"/><path d="M13.5 11.5V9.2h3v2.3z" fill="#fff"/><path d="M15 9.2V7.6h4.6l1.6 1.4M16.5 8.6c3.6.3 5.4 2.6 5.4 6.6v5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>' },
    { key: 'firstaid', name: 'First aid', short: 'First aid', color: '#fff', meaning: 'First aid: this is where the first-aid kit is kept.',
      path: '<rect x="2" y="2" width="28" height="28" rx="3" fill="#11713f"/><path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff"/>' }
  ];

  var ALL = LIST.concat(GHS, EQUIPMENT);

  /* The three groups 074's picker shows, in its order. `none` is with the
     equipment signs because it is the plain box an equipment label prints. */
  var GROUPS = [
    { id: 'ghs', name: 'Chemical hazards (GHS)', keys: GHS.map(function (s) { return s.key; }) },
    { id: 'other', name: 'Other hazards', keys: LIST.filter(function (s) { return s.key !== 'none'; }).map(function (s) { return s.key; }) },
    { id: 'equipment', name: 'Equipment and first aid', keys: ['none'].concat(EQUIPMENT.map(function (s) { return s.key; })) }
  ];

  var NOTE = 'For classroom labelling; follow your district’s chemical hygiene plan.';

  function byKey(key) {
    for (var i = 0; i < ALL.length; i++) if (ALL[i].key === key) return ALL[i];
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

  function groups() {
    return GROUPS.map(function (g) { return { id: g.id, name: g.name, keys: g.keys.slice() }; });
  }

  root.SafetySymbols = {
    list: LIST,
    ghs: GHS,
    equipment: EQUIPMENT,
    all: ALL,
    groups: groups,
    NOTE: NOTE,
    hazards: hazards,
    byKey: byKey,
    svg: svg,
    node: node
  };
})(typeof window !== 'undefined' ? window : globalThis);
