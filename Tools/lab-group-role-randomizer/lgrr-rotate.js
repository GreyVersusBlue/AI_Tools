/* Lab Group & Role Randomizer (022): handing out roles, and the multi-day
   rotation (S27, v690). Publishes window.LabRotation. A plain script that
   needs _shared/grouping.js loaded first; it touches no storage and no DOM.

     LabRotation.deal(memory, members, roles, { pinned, idsFor, seed })
       -> { assignment: { name: role|null }, memory }
     LabRotation.rotateGroup(group, roles, memory, { idsFor, seed })
       -> { group, memory }
     LabRotation.nextDay(groups, roles, memory, { idsFor, seed })
       -> { groups, memory }
     LabRotation.schedule(groups, roles, memory, { days, firstDay, idsFor, seedFor })
       -> [{ day, groups }]            (the first entry is `groups` as given)
     LabRotation.pickMembers(memory, idx)

   deal() is what 022's handOutRoles() always did, moved here so the rotation
   can run it against a copy of the memory: within a group each student takes
   the open role they held longest ago, or never (Grouping.rotateRoles(),
   method 'best'), a kept role (`pinned`, { name: role }) is handed out first,
   and the roles are then recorded in the memory before the next group is
   dealt. The memory keeps only students who have held a role, as it always
   has. With no `seed` it draws as before (a fresh seed per call), so a
   shuffle is unchanged; the rotation passes one, so the printed schedule
   and the days a teacher then rotates through are the same draw.

   A group is the page's saved shape, { station, members: [{ name, role,
   keep? }], locked? }. A rotation keeps the members, their order, the
   station and `locked`; a kept role (`keep`) stays if the role is still
   listed. Only the roles change. */
(function (global) {
  'use strict';

  function G() { return global.Grouping; }

  /** A memory holding only the members at `idx`, in that order. */
  function pickMembers(h, idx) {
    var out = { v: h.v, gen: h.gen, keys: [], names: [], seen: [], pairs: {}, roles: {} };
    idx.forEach(function (i, j) {
      out.keys.push(h.keys[i]); out.names.push(h.names[i]); out.seen.push(h.seen[i]);
      if (h.roles[i]) out.roles[j] = h.roles[i].slice();
    });
    return G().history.normalize(out);
  }

  function deal(memory, members, roles, opts) {
    opts = opts || {};
    var H = G().history;
    var pinned = opts.pinned;
    var names = members.filter(function (n, i) { return members.indexOf(n) === i; });
    var keyOf = {};
    var ided = H.identify(memory, names, typeof opts.idsFor === 'function' ? opts.idsFor(names) : undefined);
    ided.members.forEach(function (m) { keyOf['#' + m.name] = m.key; });
    var keys = members.map(function (name) { return keyOf['#' + name]; });
    var how = { method: 'best' };
    if (typeof opts.seed === 'string' || typeof opts.seed === 'number') how.seed = opts.seed;
    var assignment = {};
    if (pinned && members.some(function (n) { return pinned[n]; })) {
      var openRoles = roles.filter(function (r) { return members.every(function (n) { return pinned[n] !== r; }); });
      var freeIdx = [];
      members.forEach(function (n, i) { if (pinned[n]) assignment[n] = pinned[n]; else freeIdx.push(i); });
      if (freeIdx.length) {
        G().rotateRoles([freeIdx.map(function (i) { return keys[i]; })], openRoles, ided.history, how).byGroup[0].forEach(function (x, j) {
          assignment[members[freeIdx[j]]] = x.role;
        });
      }
    } else {
      G().rotateRoles([keys], roles, ided.history, how).byGroup[0].forEach(function (x, i) {
        assignment[members[i]] = x.role;
      });
    }
    // One entry per member in group order, so a name that is in the group
    // twice is pushed twice, as the page's old recordHistory() pushed it.
    var h = H.record(ided.history, [], { pairs: false, roles: [members.map(function (name, i) {
      return { key: keys[i], role: assignment[name] };
    })] });
    members.forEach(function (name, i) { var at = h.keys.indexOf(keys[i]); if (at !== -1) h.names[at] = name; });
    var held = h.keys.map(function (k, i) { return i; }).filter(function (i) { return h.roles[i] && h.roles[i].length; });
    return { assignment: assignment, memory: pickMembers(h, held) };
  }

  function rotateGroup(group, roles, memory, opts) {
    opts = opts || {};
    var list = group && Array.isArray(group.members) ? group.members : [];
    var members = list.map(function (m) { return m.name; });
    var pinned = {}, used = {};
    list.forEach(function (m) {
      if (!m.keep || !m.role || roles.indexOf(m.role) === -1 || used[m.role] || pinned[m.name]) return;
      used[m.role] = true; pinned[m.name] = m.role;
    });
    var d = deal(memory, members, roles, { pinned: pinned, idsFor: opts.idsFor, seed: opts.seed });
    var out = {
      station: (group && group.station) || null,
      members: list.map(function (m) {
        var o = { name: m.name, role: d.assignment[m.name] };
        if (pinned[m.name]) o.keep = true;
        return o;
      })
    };
    if (group && group.locked) out.locked = true;
    return { group: out, memory: d.memory };
  }

  function nextDay(groups, roles, memory, opts) {
    opts = opts || {};
    var mem = memory;
    var out = (groups || []).map(function (g, i) {
      var r = rotateGroup(g, roles, mem, {
        idsFor: opts.idsFor,
        seed: (typeof opts.seed === 'string' || typeof opts.seed === 'number') ? opts.seed + ':' + i : undefined
      });
      mem = r.memory;
      return r.group;
    });
    return { groups: out, memory: mem };
  }

  function schedule(groups, roles, memory, opts) {
    opts = opts || {};
    var days = Math.max(1, Math.min(6, parseInt(opts.days, 10) || 1));
    var first = Math.max(1, parseInt(opts.firstDay, 10) || 1);
    var out = [{ day: first, groups: groups }];
    var gs = groups, mem = memory;
    for (var k = 1; k < days; k++) {
      var r = nextDay(gs, roles, mem, { idsFor: opts.idsFor, seed: typeof opts.seedFor === 'function' ? opts.seedFor(first + k) : undefined });
      gs = r.groups; mem = r.memory;
      out.push({ day: first + k, groups: gs });
    }
    return out;
  }

  global.LabRotation = { deal: deal, rotateGroup: rotateGroup, nextDay: nextDay, schedule: schedule, pickMembers: pickMembers };
})(typeof window !== 'undefined' ? window : globalThis);
