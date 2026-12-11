// ct-mirror.js — "Mirror to a device": pairs this Classroom Timer with one
// other device (a student's phone) over a direct WebRTC data channel, no
// server involved. Signaling — the offer/answer SDP exchange a WebRTC
// connection needs before it can talk directly — happens by hand instead:
// this device shows a QR code, the other scans it and shows one back. See
// _shared/webrtc-pair.js for why there's no STUN/TURN server, and
// _shared/qr-scan.js for the camera-scanning half.
//
// The data channel itself is bidirectional (it's a plain RTCDataChannel),
// and both sides expose the same send()/onMessage() shape so either side can
// push to the other — HOST pushes getDisplaySnapshot() one-way to drive the
// mirrored display, and JOIN pushes `{type:'cmd', cmd:'start'|'pause'|
// 'resume'|'next'}` the other way so the phone can act as a remote. Neither
// side has to know in advance which messages the other will send; the
// message shape itself (a `type` field) is agreed by the callers in
// 004-Classroom Timer.html and mirror.html, not by this module.
//
// The channel plumbing (events to handler lists, JSON in and out, send only
// while open) is _shared/remote-channel.js since Path 22 P14, the one copy this
// file, 010's cc-remote.js and 087's cs-remote.js share; this file keeps the
// data-channel label and the export names. Pages load it after webrtc-pair.js.
//
// Covers both roles so the QR-drawing code and the small message shape the
// two sides agree on live in exactly one place:
//   - HOST, used by 004-Classroom Timer.html itself — creates the offer, scans
//     the reply, then pushes out whatever startHost().send() is given, and
//     hands incoming messages (the phone's remote-control commands) to
//     onMessage().
//   - JOIN, used by classroom-timer/mirror.html — scans the offer, shows the
//     reply, hands incoming messages (the mirrored display snapshot) to
//     onMessage(), and can send({...}) back (the remote-control commands).

/**
 * Draws `text` as a QR code onto `canvas`, through _shared/qr-draw.js's fit().
 *
 * This file used to carry its own renderer, sized at 8 px per module in the
 * canvas's pixel buffer because an SDP-sized payload's module count moves
 * from one offer to the next. That fixed the buffer and not what a camera
 * sees: the stylesheet then showed the canvas at 260 px, about 2.9 px per
 * module for the 81-module code. fit() sizes the canvas on screen instead,
 * from the room its parent has, in whole px per module and never under 4;
 * when there is not room it hides the canvas and says so beside it.
 */
export function drawQR(canvas, text) {
  return window.QrDraw.fit(canvas, text);
}

/** Host side. Resolves once the offer is ready; `offerPayload` is what to draw as a QR. */
export function startHost() {
  return window.RemoteChannel.host('timer');
}

/** Board side as the page uses it since G05 part 2: a _shared/remote.js
    controller in raw mode, on the same label, returned at once with its first
    code ready when `.ready` resolves (`offerPayload`, `onOffer`). This tool's
    own messages are unchanged: `opts.onMessage(msg)` receives what the phone
    sends and `send(msg)` sends what it always sent, while the controller adds
    the heartbeat and makes a new code by itself when the link drops
    (`onStatus`: waiting, connected, reconnecting, closed). startHost() above is
    kept as it was (remote-channel.test.mjs pins it against the frozen copy).
    Pages load remote.js after remote-channel.js. */
export function startRemote(opts) {
  return window.Remote.host(Object.assign({}, opts, { raw: true, label: 'timer' }));
}

/** Phone side's half of the heartbeat: says ping when the link opens and
    answers the board's pings; the page's own onMessage skips them with
    window.Remote.isBeat(msg). */
export function answerPings(join) {
  return window.Remote.answerPings(join);
}

/** Join side. Resolves once the answer is ready; `answerPayload` is what to draw as a QR back. */
export function startJoin(offerPayload) {
  return window.RemoteChannel.join(offerPayload);
}
