// projector-remote.test.mjs — _shared/projector-remote.js without a browser
// (wishlist WE16, part 1).
//
//   node Tools/remote/test/projector-remote.test.mjs        (npm run test:projector-remote)
//
// The adapter builds the declared commands and the state view for
// Remote.host() from a tool's own next/back/reveal/shuffle/current. This
// suite loads the real _shared/remote.js next to it, with a fake channel and an
// injected clock (the same fakes as remote.test.mjs), and checks:
//   - the command list: the four ids in order, one only for each function the
//     tool gave, with the labels the phone shows;
//   - the state: the item and the answer, cut to what Remote may carry, the
//     answer never inside the item, `shown` only when the tool says whether it
//     is revealed;
//   - a command from the phone runs the tool's function once, and is acked;
//   - STALE STEP: a second press for the step already used, a press for the
//     step before the board moved on by itself, and a press when the board is
//     not showing items, run nothing and are told where the board is;
//   - an id nobody declared, and a throwing function, run nothing wrong;
//   - the panel: nothing is started (no host, no code) until the <details> is
//     opened, and a dropped link is a NEW code, never a silent revival.
//
// Each rule is also run against a broken copy of projector-remote.js (MUTANTS
// below): the suite must fail on every one, or it is not testing that rule.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(here, '..', '..', '..');
const REMOTE_SRC = fs.readFileSync(path.join(SITE, '_shared', 'remote.js'), 'utf8');
const SOURCE = fs.readFileSync(path.join(SITE, '_shared', 'projector-remote.js'), 'utf8');

/* ── fakes (as in remote.test.mjs) ─────────────────────────────────────── */
function fakeClock() {
  let t = 1000, nextId = 1;
  const intervals = new Map();
  return {
    now: () => t,
    setInterval(fn, ms) { const id = nextId++; intervals.set(id, { fn, ms, at: t + ms }); return id; },
    clearInterval(id) { intervals.delete(id); },
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let due = null;
        for (const iv of intervals.values()) if (iv.at <= end && (!due || iv.at < due.at)) due = iv;
        if (!due) break;
        t = due.at; due.at += due.ms; due.fn();
      }
      t = end;
    }
  };
}
function fakeApi(offerPayload) {
  const h = { open: [], close: [], message: [] };
  const api = {
    offerPayload, answerPayload: 'a-' + offerPayload, sent: [], open: false,
    onOpen: fn => h.open.push(fn), onClose: fn => h.close.push(fn), onMessage: fn => h.message.push(fn),
    send(m) { if (api.open) api.sent.push(JSON.parse(JSON.stringify(m))); },
    isOpen: () => api.open, close() {}, applyAnswer() { return Promise.resolve(); },
    fireOpen() { api.open = true; h.open.forEach(f => f()); },
    fireClose() { api.open = false; h.close.forEach(f => f()); },
    fireMessage(m) { h.message.forEach(f => f(JSON.parse(JSON.stringify(m)))); },
    lastOf(t) { return api.sent.filter(m => m.t === t).pop(); },
    count(t) { return api.sent.filter(m => m.t === t).length; }
  };
  return api;
}
function fakeRC() {
  const rc = { hosts: [] };
  rc.host = () => { const a = fakeApi('o-' + (rc.hosts.length + 1)); rc.hosts.push(a); return Promise.resolve(a); };
  rc.join = (offer) => Promise.resolve(fakeApi(offer));
  return rc;
}
const tick = () => new Promise(r => setImmediate(r));

/** Just enough of a document for attach(): elements, a toggle listener, a head. */
function fakeDoc() {
  const make = (tag) => {
    const el = { tag, children: [], attrs: {}, listeners: {}, className: '', textContent: '', open: false, parentNode: null,
      appendChild(c) { c.parentNode = el; el.children.push(c); return c; },
      removeChild(c) { el.children = el.children.filter(x => x !== c); c.parentNode = null; },
      setAttribute(k, v) { el.attrs[k] = v; },
      addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
      fire(ev) { (el.listeners[ev] || []).forEach(f => f()); } };
    return el;
  };
  const doc = { body: make('body'), head: make('head'), createElement: make, getElementById: () => null, querySelector: () => null };
  return doc;
}

function load() {
  const ctx = { console, Promise, setTimeout, clearTimeout, setInterval, clearInterval, Date, JSON, Object, Array, Math, String };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(REMOTE_SRC, ctx);
  return ctx;
}
function loadWith(src) {
  const ctx = load();
  ctx.document = fakeDoc();
  vm.runInContext(src, ctx);
  return ctx;
}

/* ── the suite, as a function of the adapter's source, so the mutants can run it ── */
async function suite(src, report) {
  const ok = (c, label) => report(!!c, label);
  const eq = (a, b, label) => report(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const ctx = loadWith(src);
  const PR = ctx.ProjectorRemote;
  const Remote = ctx.Remote;

  /* a board: sentences, a place in them, and what its buttons do */
  function board(over) {
    const b = {
      items: [
        { id: 'a', broken: 'she dont like it', fixed: 'She doesn\'t like it.' },
        { id: 'b', broken: 'me and him went', fixed: 'He and I went.' },
        { id: 'c', broken: 'x'.repeat(400), fixed: 'y'.repeat(400) }
      ],
      i: 0, revealed: false, on: true, calls: [],
      next() { b.calls.push('next'); b.i = (b.i + 1) % b.items.length; b.revealed = false; },
      back() { b.calls.push('back'); b.i = (b.i + b.items.length - 1) % b.items.length; b.revealed = false; },
      reveal() { b.calls.push('reveal'); b.revealed = !b.revealed; },
      shuffle() { b.calls.push('shuffle'); b.i = 2; b.revealed = false; },
      enabled() { return b.on; },
      current() { const it = b.items[b.i]; return { item: it.broken, answer: it.fixed, key: it.id, revealed: b.revealed }; }
    };
    return Object.assign(b, over || {});
  }

  /* the command list */
  {
    const b = board();
    const s = PR.spec(b);
    eq(s.commands.map(c => c.id), ['next', 'back', 'reveal', 'shuffle'], 'the four commands, in this order');
    eq(s.commands.map(c => c.label), ['Next', 'Back', 'Reveal', 'Shuffle'], 'with the labels the phone shows');
    eq(PR.COMMANDS, ['next', 'back', 'reveal', 'shuffle'], 'the exported list is the same');
    eq(PR.spec({ next: b.next, reveal: b.reveal, current: b.current }).commands.map(c => c.id), ['next', 'reveal'], 'a tool without back or shuffle gets neither button');
    eq(PR.spec({ next: 'not a function', back: b.back }).commands.map(c => c.id), ['back'], 'only a function makes a button');
    eq(Remote.cleanCommands(s.commands).length, 4, 'every declared command passes Remote\'s own validator');
  }

  /* the state */
  {
    const b = board();
    const s = PR.spec(b);
    eq(s.state(), { item: 'she dont like it', answer: 'She doesn\'t like it.', shown: 'Answer hidden' }, 'the state is the item and its answer');
    b.revealed = true;
    eq(s.state().shown, 'Showing the answer', 'and whether the board is showing the answer');
    ok(!s.state().item.includes('doesn\'t'), 'the answer is not inside the item');
    ok(s.stateView.some(v => v.key === 'shown'), 'the view lists `shown` when the tool says whether it is revealed');
    eq(PR.spec({ next: b.next, current: () => ({ item: 'i', answer: 'a' }) }).state(), { item: 'i', answer: 'a' }, 'with no `revealed` there is no `shown`');
    b.i = 2;
    ok(s.state().item.length <= 190 && s.state().item.endsWith('…'), 'a long item is cut with an ellipsis');
    ok(s.state().answer.length <= 190, 'and a long answer');
    eq(PR.clip('  two   spaces\nand a line '), 'two spaces and a line', 'clip folds white space');
    eq(PR.spec({ next: b.next, current() { throw new Error('boom'); } }).state(), { item: '', answer: '' }, 'a throwing current() gives an empty state, not an error');
    eq(Remote.cleanState(s.state(), Remote.cleanStateView(s.stateView)).answer.length, s.state().answer.length, 'Remote keeps the whole state it is given');
  }

  /* through Remote.host: hello, command, ack, stale step */
  {
    const b = board();
    const s = PR.spec(b);
    const rc = fakeRC(), clock = fakeClock();
    const host = Remote.host({ title: 'Daily Editing', commands: s.commands, stateView: s.stateView, state: s.state,
      stepKey: s.stepKey, onCommand: s.onCommand, channel: rc, timers: clock });
    await host.ready;
    const api = rc.hosts[0];
    api.fireOpen();
    const hello = api.lastOf('hello');
    eq(hello.commands.map(c => c.id), ['next', 'back', 'reveal', 'shuffle'], 'the phone is told the four commands');
    eq(hello.state.answer, 'She doesn\'t like it.', 'and the answer, in the state sent to the phone');
    const step0 = hello.step;

    api.fireMessage({ t: 'cmd', id: 'next', step: step0 });
    await tick();
    eq(b.calls, ['next'], 'Next from the phone presses the tool\'s next once');
    const ack = api.lastOf('ack');
    ok(ack && ack.ok === true && !ack.stale, 'and is acked ok');
    const st1 = api.lastOf('state');
    eq(st1.state.item, 'me and him went', 'the new state follows it');
    ok(st1.step > step0, 'on a later step');

    api.fireMessage({ t: 'cmd', id: 'next', step: step0 });
    await tick();
    eq(b.calls, ['next'], 'STALE: a second press for the old step runs nothing');
    const ack2 = api.lastOf('ack');
    ok(ack2 && ack2.ok === false && ack2.stale === true, 'and is refused as stale');
    eq(ack2.step, st1.step, 'with the board\'s step, so the phone can catch up');

    /* the teacher moves on at the board itself: the step moves with the item */
    const before = api.lastOf('state').step;
    b.i = 2;
    host.push();
    const moved = api.lastOf('state').step;
    ok(moved > before, 'the board changing its item by itself moves the step');
    api.fireMessage({ t: 'cmd', id: 'reveal', step: before });
    await tick();
    eq(b.calls, ['next'], 'STALE: a press made against the item the board has left runs nothing');
    api.fireMessage({ t: 'cmd', id: 'reveal', step: moved });
    await tick();
    eq(b.calls, ['next', 'reveal'], 'and a press for the step it is on runs');
    ok(b.revealed === true, 'Reveal reveals on the board (the tool\'s own reveal)');
    eq(api.lastOf('state').state.shown, 'Showing the answer', 'and the phone is told');

    /* an id nobody declared, a board not showing items, a throwing function */
    const cur = api.lastOf('state').step;
    api.fireMessage({ t: 'cmd', id: 'delete-everything', step: cur });
    await tick();
    eq(b.calls, ['next', 'reveal'], 'a command nobody declared is dropped');
    b.on = false;
    api.fireMessage({ t: 'cmd', id: 'next', step: api.lastOf('state').step });
    await tick();
    eq(b.calls, ['next', 'reveal'], 'a board that is not showing items runs nothing');
    ok(api.lastOf('ack').ok === false, 'and the phone is told it was not done');
    b.on = true;
    b.shuffle = () => { throw new Error('the tool\'s bug'); };
    const s2 = PR.spec(b);
    eq(s2.onCommand('shuffle'), false, 'a throwing function is "not done", not a crash');
    eq(s2.onCommand('nope'), false, 'an id outside the four is not done');
    b.next = () => false;
    eq(PR.spec(b).onCommand('next'), false, 'a function that says false is "not done"');
    eq(PR.spec(b).onCommand('back'), true, 'and one that returns nothing is done');
  }

  /* the panel: lazy, closed, and a drop is a new code */
  {
    const rc = fakeRC(), clock = fakeClock();
    const mounted = [];
    let hosts = 0;
    const realHost = ctx.Remote.host, realMount = ctx.Remote.mountPairing;
    let seen = null;
    ctx.Remote.host = (o) => { hosts++; seen = o; return realHost(Object.assign({}, o, { channel: rc, timers: clock })); };
    ctx.Remote.mountPairing = (el, c) => { mounted.push(el); return { el }; };
    const mount = ctx.document.createElement('div');
    const phone = ctx.ProjectorRemote.attach(Object.assign(board(), { title: 'T', mount }));
    ok(phone.details && mount.children.includes(phone.details), 'the panel is a <details> inside the mount');
    eq(phone.details.open, false, 'closed by default');
    eq(hosts, 0, 'nothing is started while it is closed: no host, no code');
    phone.push();
    eq(hosts, 0, 'and push() starts nothing');
    phone.details.open = true;
    phone.details.fire('toggle');
    eq(hosts, 1, 'opening it starts the host once');
    eq(seen && seen.title, 'T', 'with the tool\'s title');
    eq(seen && seen.commands.map(c => c.id), ['next', 'back', 'reveal', 'shuffle'], 'and the four commands');
    ok(seen && typeof seen.stepKey === 'function' && typeof seen.onCommand === 'function' && typeof seen.state === 'function', 'and the step, the command handler and the state');
    eq(mounted.length, 1, 'and mounts the pairing panel');
    phone.details.fire('toggle');
    eq(hosts, 1, 'a second toggle does not start another');
    await phone.controller().ready;
    rc.hosts[0].fireOpen();
    eq(phone.controller().status(), 'connected', 'paired');
    rc.hosts[0].fireClose();
    await tick();
    eq(phone.controller().status(), 'reconnecting', 'a dropped link shows as dropped');
    eq(rc.hosts.length, 2, 'and asks for a NEW code (the old one is dead)');
    ok(rc.hosts[1].sent.length === 0, 'nothing is sent to the new code until a phone scans it');
    ctx.Remote.host = realHost; ctx.Remote.mountPairing = realMount;

    const noRemote = loadWith(src);
    noRemote.Remote = undefined;
    const m2 = noRemote.document.createElement('div');
    const p2 = noRemote.ProjectorRemote.attach(Object.assign(board(), { mount: m2 }));
    p2.details.open = true; p2.details.fire('toggle');
    ok(/did not load/.test(p2.details.children[1].children[0].textContent), 'with no Remote on the page it says so instead of throwing');
  }
}

/* ── run ────────────────────────────────────────────────────────────────── */
let passed = 0, failed = 0;
await suite(SOURCE, (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } });

const MUTANTS = [
  ['no back command', "{ id: 'back', label: 'Back', group: 'Board', fn: 'back' },", ''],
  ['reveal runs next', "{ id: 'reveal', label: 'Reveal', group: 'Board', fn: 'reveal' }", "{ id: 'reveal', label: 'Reveal', group: 'Board', fn: 'next' }"],
  ['a command for every id, function or not', "if (typeof opts[c.fn] === 'function') commands.push", "if (true) commands.push"],
  ['the step ignores the item', "return String(c.key !== undefined && c.key !== null ? c.key : c.item);", "return 'x';"],
  ['the step is not given to Remote', "          stepKey: s.stepKey,\n", ''],
  ['enabled is ignored', "if (!on) return false;", ""],
  ['a throwing function is done', "try { r = opts[def.fn](); } catch (e) { return false; }", "try { r = opts[def.fn](); } catch (e) { return true; }"],
  ['false is done', "return r !== false;\n    }\n    return { commands", "return true;\n    }\n    return { commands"],
  ['no cut', "return s.length > MAX ? s.slice(0, MAX - 1) + '\\u2026' : s;", "return s;"],
  ['the answer in the item', "var out = { item: clip(c.item), answer: clip(c.answer) };", "var out = { item: clip(c.item + ' ' + c.answer), answer: clip(c.answer) };"],
  ['no answer for the phone', "answer: clip(c.answer) };", "answer: '' };"],
  ['shown always on', "if (typeof c.revealed === 'boolean') { out.shown", "if (true) { out.shown"],
  ['started before it is opened', "    if (details.open) start();\n\n    return {", "    start();\n\n    return {"],
  ['starts on every toggle', "if (started) return;\n      started = true;", ""],
  ['open on arrival', "details.className = 'projector-remote';", "details.className = 'projector-remote'; details.open = true;"],
  ['the phone is not told the title', "title: opts.title || 'Projector',", "title: 'x',"],
  ['push before it is open starts the host', "push: function () { if (remote) {", "push: function () { start(); if (remote) {"],
  ['an eager reconnect', "controller: function () { return remote; },", "controller: function () { if (remote) remote.reoffer(); return remote; },"],
  ['no word when Remote is missing', "note.textContent = 'The phone remote did not load on this page, so it cannot pair.';", ""]
];
let killed = 0;
for (const [name, from, to] of MUTANTS) {
  if (!SOURCE.includes(from)) { failed++; console.log(`  FAIL mutant "${name}": its text is no longer in projector-remote.js`); continue; }
  let fails = 0;
  try { await suite(SOURCE.replace(from, to), (c) => { if (!c) fails++; }); } catch (e) { fails++; }
  if (fails) killed++; else { failed++; console.log(`  FAIL mutant "${name}" survived: the suite does not test it`); }
}
console.log(`projector-remote.test: ${passed} passed, ${failed} failed; ${killed}/${MUTANTS.length} mutants killed`);
process.exit(failed ? 1 : 0);
