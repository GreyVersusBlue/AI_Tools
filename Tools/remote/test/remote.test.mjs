// remote.test.mjs — _shared/remote.js without a browser (G05 part 1).
//
//   node Tools/remote/test/remote.test.mjs        (npm run test:remote)
//
// A fake RemoteChannel and an injected clock: the heartbeat's timing (a ping
// every heartbeatMs, a drop after timeoutMs of silence, and not before), a
// command whose id was never declared dropped, a bad argument dropped, a
// new code asked for exactly once per drop (a timeout and the channel's own
// late 'close' are one drop), the old channel's events ignored once a new
// code exists, and the phone side's mirror of the same. The browser half is
// smoke-remote-pair.mjs, which pairs two real Chromium pages.
//
// Each rule is also run against a broken copy of the file (MUTANTS below):
// the suite must fail on every one, or it is not testing that rule.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(here, '..', '..', '..');
const SOURCE = fs.readFileSync(path.join(SITE, '_shared', 'remote.js'), 'utf8');

/* ── fakes ─────────────────────────────────────────────────────────────── */
function fakeClock() {
  let t = 1000, nextId = 1;
  const intervals = new Map();
  return {
    now: () => t,
    setInterval(fn, ms) { const id = nextId++; intervals.set(id, { fn, ms, at: t + ms }); return id; },
    clearInterval(id) { intervals.delete(id); },
    /** Move time on by ms, firing every interval due on the way, in order. */
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let due = null, dueId = null;
        for (const [id, iv] of intervals) if (iv.at <= end && (!due || iv.at < due.at)) { due = iv; dueId = id; }
        if (!due) break;
        t = due.at;
        due.at += due.ms;
        due.fn();
        if (!intervals.has(dueId)) continue;
      }
      t = end;
    },
    live: () => intervals.size
  };
}

function fakeApi(offerPayload) {
  const h = { open: [], close: [], message: [] };
  const api = {
    offerPayload,
    answerPayload: 'a-' + offerPayload,
    sent: [], closed: 0, answers: [], open: false,
    onOpen: fn => h.open.push(fn), onClose: fn => h.close.push(fn), onMessage: fn => h.message.push(fn),
    send(m) { if (api.open) api.sent.push(JSON.parse(JSON.stringify(m))); },
    isOpen: () => api.open,
    close() { api.closed++; },
    applyAnswer(a) { api.answers.push(a); return Promise.resolve(); },
    // driving the fake
    fireOpen() { api.open = true; h.open.forEach(f => f()); },
    fireClose() { api.open = false; h.close.forEach(f => f()); },
    fireMessage(m) { h.message.forEach(f => f(JSON.parse(JSON.stringify(m)))); },
    lastOf(t) { return api.sent.filter(m => m.t === t).pop(); },
    count(t) { return api.sent.filter(m => m.t === t).length; }
  };
  return api;
}

function fakeRC() {
  const rc = { hosts: [], joins: [], labels: [] };
  rc.host = (label) => { rc.labels.push(label); const a = fakeApi('o-' + (rc.hosts.length + 1)); rc.hosts.push(a); return Promise.resolve(a); };
  rc.join = (offer, opts) => { const a = fakeApi(offer); a.joinOpts = opts; rc.joins.push(a); return Promise.resolve(a); };
  return rc;
}

const tick = () => new Promise(r => setImmediate(r));

function load(src) {
  const ctx = { console, Promise, setTimeout, clearTimeout, setInterval, clearInterval, Date, JSON, Object, Array, Math };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.Remote;
}

/* ── the suite, as a function of a Remote, so the mutants can run it ──── */
async function suite(Remote, report) {
  const ok = (c, label) => report(!!c, label);
  const eq = (a, b, label) => report(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  const COMMANDS = [
    { id: 'start', label: 'Start', group: 'Timer' },
    { id: 'add', label: 'Add minutes', group: 'Timer', arg: { kind: 'number', min: 1, max: 30 } },
    { id: 'pick', label: 'Pick a mode', arg: { kind: 'choice', choices: ['quiet', 'pairs'] } },
    { id: 'reset', label: 'Reset', confirm: 'Reset the timer?' }
  ];

  /* validators */
  {
    const c = Remote.cleanCommands([
      ...COMMANDS,
      { id: 'start', label: 'Duplicate' },
      { id: 'bad id!', label: 'x' },
      { id: 'nolabel' },
      { id: 'weird', label: 'Weird', arg: { kind: 'colour' } },
      { id: 'inverted', label: 'Inverted', arg: { kind: 'number', min: 5, max: 1 } },
      { id: 'extra', label: 'Extra', onclick: 'alert(1)', html: '<b>' },
      'not an object'
    ]);
    eq(c.map(x => x.id), ['start', 'add', 'pick', 'reset', 'extra'], 'cleanCommands keeps well-formed unique commands only');
    eq(Object.keys(c[4]), ['id', 'label'], 'and only the fields it knows');
    eq(c[3].confirm, 'Reset the timer?', 'a confirm text survives');
    eq(Remote.cleanCommands([{ id: 'l', label: 'x'.repeat(200) }])[0].label.length, 60, 'a long label is cut to 60');
    eq(Remote.cleanState({ a: 'x', b: 2, c: { evil: 1 }, d: Infinity, e: true, f: null, g: 'not declared' },
      [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'd' }, { key: 'e' }, { key: 'f' }]),
      { a: 'x', b: 2, e: true, f: null }, 'cleanState keeps declared flat values only');
    const h = Remote.readHello({ t: 'hello', v: 1, title: 'T', commands: COMMANDS, stateView: [{ key: 'left', label: 'Left' }], state: { left: '4:00', other: 1 } });
    eq(h && h.state, { left: '4:00' }, 'readHello keeps the declared state');
    eq(Remote.readHello({ t: 'hello', v: 2, title: 'T' }), null, 'a hello of another version is not read');

    /* part 1 verifier carry-overs: an id named like an Object method, and a declared step */
    eq(Remote.cleanCommands([{ id: 'toString', label: 'T' }, { id: 'constructor', label: 'C' }]).map(x => x.id),
      ['toString', 'constructor'], 'an id named like an Object method is kept (the seen map has no prototype)');
    eq(Remote.cleanStateView([{ key: 'valueOf', label: 'V' }]).map(x => x.key), ['valueOf'], 'and a state key too');
    eq(Remote.cleanCommands([{ id: 'c', label: 'C', arg: { kind: 'choice', choices: ['hasOwnProperty', 'b'] } }])[0].arg.choices,
      ['hasOwnProperty', 'b'], 'and a choice too');
    const stepCmds = Remote.cleanCommands([{ id: 'n', label: 'N', arg: { kind: 'number', min: 1, max: 30, step: 5 } },
      { id: 'h', label: 'H', arg: { kind: 'number', step: 0.5 } }]);
    eq(Remote.checkCommand({ t: 'cmd', id: 'n', arg: 11 }, stepCmds), { id: 'n', arg: 11 }, 'a number on its step (from min) runs');
    eq(Remote.checkCommand({ t: 'cmd', id: 'n', arg: 10 }, stepCmds), null, 'a number off its step is dropped');
    eq(Remote.checkCommand({ t: 'cmd', id: 'h', arg: 2.5 }, stepCmds), { id: 'h', arg: 2.5 }, 'a step with no min counts from 0');
    eq(Remote.checkCommand({ t: 'cmd', id: 'h', arg: 2.25 }, stepCmds), null, 'and holds to it');
  }

  /* raw mode (part 2): a tool's own messages through, the heartbeat only once the phone pings */
  {
    const rrc = fakeRC();
    const rclock = fakeClock();
    const got = [];
    const raw = Remote.host({ raw: true, label: 'timer', channel: rrc, timers: rclock, heartbeatMs: 3000, timeoutMs: 9000,
      onMessage: (m) => { got.push(m); if (m.boom) throw new Error('the tool\'s bug'); } });
    const rstat = [];
    raw.onStatus(s => rstat.push(s));
    await raw.ready;
    eq(rrc.labels, ['timer'], 'raw mode uses the tool\'s own label');
    eq(raw.send({ text: '1:00' }), false, 'nothing is sent before the link opens');
    const r1 = rrc.hosts[0];
    r1.fireOpen();
    eq(raw.status(), 'connected', 'raw: the channel opening is connected');
    eq(r1.count('hello'), 0, 'raw: no hello');
    rclock.advance(30000);
    eq(r1.count('ping'), 0, 'raw: an older phone page that never pings is never sent a ping');
    eq(raw.status(), 'connected', 'and is not timed out (its channel\'s close still counts)');
    eq(raw.send({ text: '4:59', running: true }), true, 'raw: send() passes the tool\'s message');
    eq(r1.sent.pop(), { text: '4:59', running: true }, 'unchanged');
    r1.fireMessage({ type: 'cmd', cmd: 'start' });
    r1.fireMessage({ cmd: 'timer_toggle' });
    r1.fireMessage({ boom: true });
    r1.fireMessage({ type: 'cmd', cmd: 'pause' });
    eq(got, [{ type: 'cmd', cmd: 'start' }, { cmd: 'timer_toggle' }, { boom: true }, { type: 'cmd', cmd: 'pause' }],
      'raw: every message reaches onMessage as it arrived, a throw in it stops nothing');
    eq(r1.count('ack'), 0, 'raw: nothing is acked');
    raw.push();
    eq(r1.count('state'), 0, 'raw: push() sends no state');
    r1.fireMessage({ t: 'ping' });
    eq(r1.lastOf('pong') ? 1 : 0, 1, 'raw: the phone\'s first ping is answered');
    eq(got.length, 4, 'and is not handed to the tool');
    rclock.advance(3000);
    eq(r1.count('ping'), 1, 'raw: once the phone has pinged, the board pings every heartbeatMs');
    r1.fireMessage({ t: 'pong' });
    eq(got.length, 4, 'a pong is not handed to the tool either');
    rclock.advance(9000);
    eq(raw.status(), 'reconnecting', 'raw: silence for timeoutMs after that is a drop');
    await tick();
    eq(rrc.hosts.length, 2, 'raw: a new code by itself');
    eq(rrc.labels[1], 'timer', 'on the same label');
    const r2 = rrc.hosts[1];
    r2.fireOpen();
    rclock.advance(30000);
    eq(r2.count('ping'), 0, 'raw: the new link waits for its own phone to ping (an older phone may scan it)');
    r2.fireMessage({ t: 'ping' });
    rclock.advance(3000);
    eq(r2.count('ping'), 1, 'raw: and its phone pinging starts the heartbeat on the new link');
    r2.fireClose();
    eq(raw.status(), 'reconnecting', 'raw: the channel closing is a drop too');
    await tick();
    eq(rrc.hosts.length, 3, 'and asks for one new code');
    eq(rstat, ['connected', 'reconnecting', 'connected', 'reconnecting'], 'raw: the status sequence');
    raw.close();
    eq(raw.send({ x: 1 }), false, 'nothing is sent after close');

    /* the phone half */
    const papi = fakeApi('o-p');
    Remote.answerPings(papi);
    papi.fireOpen();
    eq(papi.count('ping'), 1, 'answerPings: the phone says ping once when the link opens');
    papi.fireMessage({ t: 'ping' });
    eq(papi.count('pong'), 1, 'and answers a ping with a pong');
    papi.fireMessage({ text: '1:00' });
    eq(papi.count('pong'), 1, 'and nothing else');
    ok(Remote.isBeat({ t: 'ping' }) && Remote.isBeat({ t: 'pong' }), 'isBeat knows a ping and a pong');
    ok(!Remote.isBeat({ text: '1:00' }) && !Remote.isBeat(null) && !Remote.isBeat({ type: 'cmd' }), 'and nothing else');
  }

  /* the board's step counter */
  {
    let k = 'segment 1';
    const st = Remote.steps(() => k);
    eq(st.current(), 0, 'steps start at 0');
    eq(st.current(), 0, 'and stay while the key stays (a ticking clock is not in the key)');
    k = 'segment 2';
    eq(st.current(), 1, 'a change at the board moves the step');
    eq(st.ran(), 2, 'a command that ran moves it once');
    ok(st.check(2) && !st.check(1) && !st.check(3) && !st.check(undefined) && !st.check('2'), 'check() takes only the step the board is on');
    eq(st.stamp({ text: '1:00' }), { text: '1:00', step: 2, board: st.id }, 'stamp() adds it to a snapshot, with the page load\'s id');
    ok(typeof st.id === 'string' && st.id.length >= 4 && st.id !== Remote.steps().id, 'each counter has its own id');
    const f = Remote.follow();
    ok(f.see(5, 'aaaa') && f.step() === 5, 'a follower takes a step');
    ok(!f.see(4, 'aaaa'), 'and drops an older one from the same board');
    eq(f.refused(9, 'aaaa'), 9, 'a refusal waits');
    ok(f.see(0, 'bbbb') && f.step() === 0 && f.waiting() === null, 'a reloaded board (a new id) is followed from its step 0, the wait dropped');
    // AI-321: a refusal leaves a lasting line until the next press (or 4 s).
    let noted = 0;
    const g = Remote.follow({ onNotice: () => { noted++; } });
    eq(g.notice(), null, 'no refusal, no note');
    g.refused(3, 'cccc');
    g.see(3, 'cccc');                                  // the fresh state arrives at once and ends the wait
    ok(g.waiting() === null && g.notice() === Remote.REFUSED_TEXT, 'the wait ends with the state but the refusal note stays');
    g.stamp({ type: 'cmd' });
    ok(g.notice() === null && noted >= 2, 'the next press clears the note, and the page is told');
    const bare = Remote.steps();
    eq(bare.current(), 0, 'with no key only commands move it');
    bare.ran();
    eq(bare.current(), 1, 'one command, one step');
  }

  /* host: the first code, connect, hello */
  const rc = fakeRC();
  const clock = fakeClock();
  let leftValue = '5:00';
  const ran = [];
  const statuses = [];
  const ctrl = Remote.host({
    title: 'Toy', commands: COMMANDS, stateView: [{ key: 'left', label: 'Time left' }],
    state: () => ({ left: leftValue, secret: 'never sent' }),
    onCommand: (id, arg) => { ran.push([id, arg]); return id !== 'reset'; },
    heartbeatMs: 3000, timeoutMs: 9000, channel: rc, timers: clock
  });
  ctrl.onStatus(s => statuses.push(s));
  const offers = [];
  ctrl.onOffer(o => offers.push(o));
  eq(ctrl.status(), 'waiting', 'a new controller is waiting');
  await ctrl.ready;
  eq(ctrl.offerPayload, 'o-1', 'its first code is ready once ready resolves');
  eq(rc.labels, ['gvb-remote'], 'one channel, on the default label');
  await ctrl.applyAnswer('  a-reply  ');
  eq(rc.hosts[0].answers, ['a-reply'], 'applyAnswer hands the trimmed reply to the channel');
  let rejected = false;
  await ctrl.applyAnswer('   ').catch(() => { rejected = true; });
  ok(rejected, 'an empty reply is refused');

  const ch1 = rc.hosts[0];
  ch1.fireOpen();
  eq(ctrl.status(), 'connected', 'the channel opening is connected');
  const hello = ch1.lastOf('hello');
  ok(hello && hello.v === 1 && hello.title === 'Toy', 'the host says hello with its title');
  eq(hello && hello.state, { left: '5:00' }, 'hello carries only the declared state');
  eq(hello && hello.commands.length, 4, 'and the declared commands');

  /* heartbeat timing */
  clock.advance(2999);
  eq(ch1.count('ping'), 0, 'no ping before heartbeatMs');
  clock.advance(1);
  eq(ch1.count('ping'), 1, 'a ping at heartbeatMs');
  ch1.fireMessage({ t: 'pong' });
  clock.advance(6000);
  eq(ch1.count('ping'), 3, 'a ping every heartbeatMs');
  eq(ctrl.status(), 'connected', 'still connected while pongs come back');
  ch1.fireMessage({ t: 'ping' });
  eq(ch1.lastOf('pong') ? 1 : 0, 1, 'a ping from the phone is answered with a pong');

  /* commands */
  eq(hello && hello.step, 0, 'the hello says the board is on step 0');
  ch1.fireMessage({ t: 'cmd', id: 'start', step: 0 });
  await tick();
  eq(ran.pop(), ['start', undefined], 'a declared command for the board\'s step runs');
  eq(ch1.lastOf('ack'), { t: 'ack', id: 'start', ok: true, step: 1 }, 'and is acked ok, one step on');
  eq(ch1.lastOf('state'), { t: 'state', state: { left: '5:00' }, step: 1 }, 'and the state is pushed after it, with the step');
  ch1.fireMessage({ t: 'cmd', id: 'reset', step: 1 });
  await tick();
  eq(ch1.lastOf('ack'), { t: 'ack', id: 'reset', ok: false, step: 1 }, 'a command the tool refused is acked not ok (and moves no step)');

  /* the step: a command for any other step is refused, nothing runs */
  {
    const ranBefore = ran.length, statesBefore = ch1.count('state');
    ch1.fireMessage({ t: 'cmd', id: 'start', step: 0 });   // a double tap: the phone had not seen step 1 yet
    await tick();
    eq(ran.length, ranBefore, 'a command for an old step runs nothing');
    eq(ch1.lastOf('ack'), { t: 'ack', id: 'start', ok: false, stale: true, step: 1 }, 'and is acked stale with the board\'s step');
    eq(ch1.count('state'), statesBefore + 1, 'and the state is pushed so the phone catches up');
    ch1.fireMessage({ t: 'cmd', id: 'start', step: 7 });   // a step the board has never been on
    ch1.fireMessage({ t: 'cmd', id: 'start' });            // no step at all
    ch1.fireMessage({ t: 'cmd', id: 'start', step: '1' }); // a step that is not a number
    ch1.fireMessage({ t: 'cmd', id: 'start', step: 1.5 });
    await tick();
    eq(ran.length, ranBefore, 'a future step, a missing one and a malformed one run nothing');
    eq(ctrl.stats().stale, 5, 'each refusal counted');
    eq(ctrl.step(), 1, 'and the board\'s step is unchanged');
  }

  const before = ran.length, acksBefore = ch1.count('ack');
  ch1.fireMessage({ t: 'cmd', id: 'format_disk' });
  ch1.fireMessage({ t: 'cmd', id: '__proto__' });
  ch1.fireMessage({ t: 'cmd', id: 'start', arg: 3 });
  ch1.fireMessage({ t: 'cmd', id: 'add' });
  ch1.fireMessage({ t: 'cmd', id: 'add', arg: 31 });
  ch1.fireMessage({ t: 'cmd', id: 'add', arg: '5' });
  ch1.fireMessage({ t: 'cmd', id: 'pick', arg: 'chaos' });
  ch1.fireMessage({ t: 'cmd', id: 'pick', arg: { toString: 'quiet' } });
  await tick();
  eq(ran.length, before, 'an unknown id or a bad argument runs nothing');
  eq(ch1.count('ack'), acksBefore, 'and is not answered');
  eq(ctrl.stats().dropped, 8, 'each one counted as dropped');
  ch1.fireMessage({ t: 'cmd', id: 'add', arg: 30, step: 1 });
  ch1.fireMessage({ t: 'cmd', id: 'pick', arg: 'pairs', step: 2 });
  await tick();
  eq(ran.slice(-2), [['add', 30], ['pick', 'pairs']], 'an argument inside its declaration is passed on');

  leftValue = '3:00';
  ctrl.push();
  eq(ch1.lastOf('state'), { t: 'state', state: { left: '3:00' }, step: 3 }, 'push() sends the declared state now');

  /* a drop: silence for timeoutMs */
  const pingsBefore = ch1.count('ping');
  clock.advance(8999 - 0); // last message (the cmd acks) was at the same instant as the last advance
  ok(ctrl.status() === 'connected', 'not dropped before timeoutMs of silence');
  clock.advance(3000);
  eq(ctrl.status(), 'reconnecting', 'silence for timeoutMs marks reconnecting');
  ok(ch1.count('ping') > pingsBefore, 'pings went on during the silence');
  await tick();
  eq(rc.hosts.length, 2, 'and a new code is asked for');
  eq(rc.labels[1], 'gvb-remote', 'on the same label');
  eq(ch1.closed, 1, 'the old channel is closed');
  eq(ctrl.offerPayload, 'o-2', 'the controller holds the new code');
  eq(offers.filter(Boolean), ['o-1', 'o-2'], 'onOffer fired for the new code');
  ch1.fireClose(); // the old channel's own late close: the same drop
  await tick();
  eq(rc.hosts.length, 2, 'the old channel closing late asks for no second code');
  eq(ctrl.stats().reoffers, 1, 'exactly one re-offer for the drop');
  clock.advance(30000);
  eq(rc.hosts.length, 2, 'and no more while nobody has scanned the new one');
  eq(clock.live(), 0, 'no heartbeat runs while reconnecting');
  ch1.fireMessage({ t: 'cmd', id: 'start', step: ctrl.step() });
  await tick();
  eq(ran.length, before + 2, 'a command arriving on the old channel is ignored');

  /* rescan: the second channel opens */
  const ch2 = rc.hosts[1];
  ch2.fireOpen();
  eq(ctrl.status(), 'connected', 'the new channel opening is connected again');
  ok(ch2.lastOf('hello'), 'with a fresh hello');
  ch1.fireClose(); // the first channel, long gone, closing once more
  await tick();
  eq(ctrl.status(), 'connected', 'an old channel closing does not touch the new connection');
  eq(rc.hosts.length, 2, 'and asks for no code');

  /* a drop: the channel closes */
  ch2.fireClose();
  eq(ctrl.status(), 'reconnecting', 'a closed channel marks reconnecting at once');
  await tick();
  eq(rc.hosts.length, 3, 'and asks for a new code');
  rc.hosts[2].fireClose(); // the waiting code's channel failing before anyone scanned it
  await tick();
  eq(rc.hosts.length, 3, 'a waiting code that fails asks for no other by itself (no loop; New code is the button)');
  clock.advance(20000);
  await tick();
  eq(rc.hosts.length, 3, 'once: the stopped heartbeat does not ask again');
  eq(ctrl.stats().reoffers, 2, 'two drops, two re-offers');

  /* New code by hand while waiting stays waiting-ish; close stops everything */
  await ctrl.reoffer();
  eq(rc.hosts.length, 4, 'New code asks for another code');
  eq(rc.hosts[2].closed, 1, 'and closes the one it replaces');
  ctrl.close();
  eq(ctrl.status(), 'closed', 'close() is closed');
  eq(rc.hosts[3].closed, 1, 'and closes the channel');
  rc.hosts[3].fireOpen();
  eq(ctrl.status(), 'closed', 'a channel opening after close changes nothing');
  eq(statuses, ['connected', 'reconnecting', 'connected', 'reconnecting', 'closed'], 'the status sequence');

  /* the phone side */
  const pclock = fakeClock();
  const sess = await Remote.join('o-9', { channel: rc, timers: pclock, heartbeatMs: 3000, timeoutMs: 9000 });
  const ph = rc.joins[0];
  eq(ph.joinOpts, { fireIfOpen: true }, 'the phone joins with fireIfOpen');
  eq(sess.answerPayload, 'a-o-9', 'the phone has its reply code');
  const pstat = [], states = [], acks = [];
  let gotHello = null;
  sess.onStatus(s => pstat.push(s));
  sess.onHello(h => { gotHello = h; });
  sess.onState(s => states.push(s));
  sess.onAck((id, okd) => acks.push([id, okd]));
  eq(sess.send('start'), false, 'nothing is sent before the hello');
  ph.fireOpen();
  ph.fireMessage({ t: 'state', state: { left: '1' } });
  eq(states.length, 0, 'state before the hello is ignored');
  const steps = [];
  sess.onStep(i => steps.push([i.step, i.waiting]));
  ph.fireMessage({ t: 'hello', v: 1, title: '<img src=x onerror=alert(1)>', commands: COMMANDS, stateView: [{ key: 'left', label: 'Left' }], state: { left: '2:00' }, step: 4 });
  eq(sess.status(), 'connected', 'the hello makes the phone connected');
  eq(gotHello && gotHello.title, '<img src=x onerror=alert(1)>', 'the title is kept as text (the page writes it with textContent)');
  eq(sess.step(), 4, 'the phone takes the board\'s step from the hello');
  ph.fireMessage({ t: 'state', state: { left: '1:59', injected: 'x' }, step: 4 });
  eq(states.pop(), { left: '1:59' }, 'state is kept to the declared keys');
  eq(sess.send('add', 5), true, 'a command is sent while connected');
  eq(ph.lastOf('cmd'), { t: 'cmd', id: 'add', arg: 5, step: 4 }, 'as { t:cmd, id, arg, step }, the step it was showing');
  ph.fireMessage({ t: 'ack', id: 'add', ok: true, step: 5 });
  ph.fireMessage({ t: 'ack', id: 'bad id!', ok: true });
  eq(acks, [['add', true]], 'acks are passed on, malformed ones dropped');

  /* the step, phone side: a refusal waits for the board's step; late state is dropped */
  ph.fireMessage({ t: 'state', state: { left: '1:50' }, step: 5 });
  ph.fireMessage({ t: 'ack', id: 'add', ok: false, stale: true, step: 7 });
  eq(acks.pop(), ['add', false], 'a stale ack is not ok');
  eq(sess.waiting(), 7, 'and the phone waits for the board\'s step 7');
  eq(steps[steps.length - 1], [5, 7], 'onStep says so');
  eq(Remote.waitingText(7), 'Waiting for step 7 from the board…', 'in these words');
  const cmdsBefore = ph.count('cmd');
  eq(sess.send('start'), false, 'nothing is sent while waiting');
  eq(ph.count('cmd'), cmdsBefore, 'and nothing went');
  ph.fireMessage({ t: 'state', state: { left: '9:99' }, step: 3 });
  eq(states[states.length - 1], { left: '1:50' }, 'a state older than the newest shown is dropped (out of order)');
  ph.fireMessage({ t: 'state', state: { left: '1:40' }, step: 6 });
  eq(sess.waiting(), 7, 'step 6 is not the step it waits for');
  ph.fireMessage({ t: 'state', state: { left: '1:30' }, step: 7 });
  eq(sess.waiting(), null, 'step 7 arriving ends the wait');
  eq(steps[steps.length - 1], [7, null], 'onStep says so');
  eq(sess.send('start'), true, 'and commands go again');
  eq(ph.lastOf('cmd'), { t: 'cmd', id: 'start', step: 7 }, 'carrying step 7');
  ph.fireMessage({ t: 'ack', id: 'start', ok: false, stale: true, step: 7 });
  eq(sess.waiting(), null, 'a refusal for a step already shown leaves nothing to wait for');
  ph.fireMessage({ t: 'state', state: { left: '1:20' }, step: 8 });
  pclock.advance(3000);
  eq(ph.count('ping'), 1, 'the phone pings too');
  ph.fireMessage({ t: 'pong' });
  pclock.advance(8999);
  eq(sess.status(), 'connected', 'the phone is not dropped before timeoutMs');
  pclock.advance(3001);
  eq(sess.status(), 'reconnecting', 'silence for timeoutMs makes the phone reconnecting');
  eq(ph.closed, 1, 'and closes its channel');
  ph.fireClose();
  eq(pstat, ['connected', 'reconnecting'], 'the phone status changes once per drop');
  eq(sess.send('start'), false, 'nothing is sent while reconnecting');
}

/* ── run it, then the mutants ─────────────────────────────────────────── */
let passed = 0, failed = 0;
await suite(load(SOURCE), (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } });

const MUTANTS = [
  ['a key change moves no step', "if (k !== last) { last = k; step++; }", "if (k !== last) { last = k; }"],
  ['board ignores the step', "if (!stepper.check(m.step)) {", "if (false) {"],
  ['a reloaded board is not followed', "if (board !== null) { latest = -1; waiting = null; }", ""],
  ['hello keeps no step', "step: isStep(msg.step) ? msg.step : null", "step: null"],
  ['no step after a command', "if (r !== false) stepper.ran();", ""],
  ['phone keeps late state', "if (s < latest) return false;", ""],
  ['phone never waits', "if (isStep(s) && s > latest) waiting = ", "if (false) waiting = "],
  ['phone sends while waiting', "|| follower.waiting() !== null) return false;", ") return false;"],
  ['wait never ends', "if (waiting !== null && s >= waiting) waiting = null;", ""],
  ['no id check', "if (!cmd) return null;", "if (!cmd) return { id: msg.id };"],
  ['no max check', "if (a.max !== undefined && msg.arg > a.max) return null;", ""],
  ['no choice check', "return a.choices.indexOf(msg.arg) >= 0 ? { id: cmd.id, arg: msg.arg } : null;", "return { id: cmd.id, arg: msg.arg };"],
  ['re-offer twice per drop', "if (closed || status !== 'connected') return; // once per drop", "if (closed) return; // once per drop"],
  ['timeout never fires', "if (timers.now() - lastSeen >= timeout)", "if (false)"],
  ['timeout early', "if (timers.now() - lastSeen >= timeout)", "if (timers.now() - lastSeen >= timeout / 2)"],
  ['stale generation listened to', "a.onClose(function () { if (my === gen) lost(); });", "a.onClose(function () { lost(); });"],
  ['state not cleaned', "return cleanState(s, stateView);", "return s;"],
  ['no pong', "if (m.t === 'ping') { api.send({ t: 'pong' }); return; }", "if (m.t === 'ping') return;"],
  ['seen map with a prototype', "var seen = Object.create(null), out = [];", "var seen = {}, out = [];"],
  ['no step check', "if (Math.abs(k - Math.round(k)) > 1e-9) return null;", ""],
  ['raw pings an older phone', "if (raw) return; // no hello", "if (raw) { beat.start(); return; } // no hello"],
  ['raw sends a hello', "if (raw) return; // no hello", "// no hello"],
  ['raw hands pings to the tool', "if (raw && m.t === 'ping' && !peerBeats) { peerBeats = true; beat.start(); }",
    "if (raw && m.t === 'ping') { try { opts.onMessage(m); } catch (e) {} if (!peerBeats) { peerBeats = true; beat.start(); } }"],
  ['raw drops the tool\'s messages', "try { if (typeof opts.onMessage === 'function') opts.onMessage(m); }", "try { }"],
  ['raw: the new link trusts the old phone', "      peerBeats = false;\n", ""],
  ['phone never announces', "api.onOpen(function () { api.send({ t: 'ping' }); });", ""]
];
let killed = 0;
for (const [name, from, to] of MUTANTS) {
  if (!SOURCE.includes(from)) { failed++; console.log(`  FAIL mutant "${name}": its text is no longer in remote.js`); continue; }
  let fails = 0;
  try { await suite(load(SOURCE.replace(from, to)), (c) => { if (!c) fails++; }); } catch (e) { fails++; }
  if (fails) killed++; else { failed++; console.log(`  FAIL mutant "${name}" survived: the suite does not test it`); }
}
console.log(`remote.test: ${passed} passed, ${failed} failed; ${killed}/${MUTANTS.length} mutants killed`);
process.exit(failed ? 1 : 0);
