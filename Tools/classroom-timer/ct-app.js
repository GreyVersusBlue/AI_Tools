// ct-app.js — controller for all six Classroom Timer modes. One `phase` object
// is reused across modes; countdown-family modes (countdown, transition,
// round-robin, agenda) drive it from an `endAt` timestamp so pausing/resuming
// and tab throttling never drift, while random/stopwatch drive it from an
// accumulated elapsed base for the same reason.

import { load, save, loadRunning, saveRunning, clearRunning, MAX_AGENDA_SEGMENTS } from './ct-store.js';
import * as Sounds from './ct-sounds.js';
import * as Engine from './ct-engine.js';
import { initBoard } from './ct-board.js';

const RING_R = 90;
const RING_C = 2 * Math.PI * RING_R;
const COUNTDOWN_LIKE = new Set(['countdown', 'transition', 'roundrobin', 'agenda']);
// How long the silent "flash at zero" visual cue stays on screen once triggered
// (companion to the audio alert — see startZeroFlash()/stopZeroFlash() below).
const ZERO_FLASH_MS = 4000;
const BASE_TITLE = document.title;
const PRESET_ICONS = ['⏱', '📝', '🔔', '🤫', '🧹', '✋', '💬', '🎯'];

let prefs = load();
let mode = prefs.activeTab;
let timerId = null;
let phase = { status: 'idle' };
let board = null;   // the timer board's handle (ct-board.js), once the full view is up

const els = {};
function q(id) { return document.getElementById(id); }

function effectiveVolume() {
  return prefs.sound.muted ? 0 : prefs.sound.volume;
}

/* _shared/countdown.js's formatter (Path 22 P5), with the display this page
   has always had: nearest second, zero-padded minutes. The phase's arithmetic
   (start, pause, resume, a station or segment change, the tick) runs on the
   same file through ct-engine.js (Path 22 P13); overtime stays this page's own. */
function formatTime(ms) {
  return window.Countdown.format(ms, { pad: true, round: 'round' });
}

function setRing(fraction) {
  const f = Math.min(1, Math.max(0, fraction));
  els.ringFg.style.strokeDashoffset = String(RING_C * (1 - f));
}

function setRingVisible(visible) {
  els.ringWrap.classList.toggle('ring-hidden', !visible);
}

function paint(displayMs, fraction) {
  els.timeDisplay.textContent = formatTime(displayMs);
  if (fraction != null) setRing(fraction);
  paintStrip(displayMs, fraction);
  updateTabTitle();
}

/* ---- Ambient period strip -------------------------------------------------
   A browser tab cannot float above PowerPoint, so the honest version of "a
   thin bar over the slide deck" is a second window of this page, opened
   small, resized thin, and parked at the top of the screen. `?strip=1` puts
   that window into strip mode: the same phase, the same tick loop, the same
   numbers — everything else hidden by CSS.

   The strip window follows the main one through `ct_running_v1`, the key the
   tool already writes on every start/pause/resume so a reload can pick a
   countdown back up. No new channel, no new schema: the strip listens for the
   `storage` event on that key and re-runs the same restore path.
--------------------------------------------------------------------------- */
const STRIP_MODE = new URLSearchParams(location.search).get('strip') === '1';

function paintStrip(displayMs, fraction) {
  if (!STRIP_MODE || !els.ambientStrip) return;
  const live = phase.status === 'running' || phase.status === 'paused';
  els.ambientStrip.classList.toggle('live', live);
  els.ambientTime.textContent = live ? formatTime(displayMs) : '--:--';
  // The label is whatever the full view is calling this stretch of time: the
  // agenda segment if there is one, otherwise the mode's own sub-display.
  const seg = els.agendaCurrent && !els.agendaCurrent.hidden ? els.agendaCurrent.textContent : '';
  els.ambientLabel.textContent = live
    ? (seg || els.subDisplay.textContent || MODE_LABELS[mode] || '')
    : '';
  const pct = (fraction == null) ? 0 : Math.min(1, Math.max(0, fraction)) * 100;
  els.ambientFill.style.width = pct + '%';
  const urgency = els.ringWrap ? els.ringWrap.dataset.urgency : '';
  els.ambientStrip.classList.toggle('warn', live && urgency === 'warn');
  els.ambientStrip.classList.toggle('danger', live && urgency === 'critical');
  if (phase.status === 'paused') els.ambientLabel.textContent = 'Paused — ' + els.ambientLabel.textContent;
}

const MODE_LABELS = {
  countdown: 'Countdown', transition: 'Transition', random: 'Random interval',
  stopwatch: 'Stopwatch', roundrobin: 'Round-robin', agenda: 'Agenda',
};

/** Mirrors the remaining/elapsed time into the browser tab title so it's
    readable from a taskbar or an alt-tab list when the tool is behind slides.
    Reverts to the plain title once nothing is running. */
function updateTabTitle() {
  document.title = (phase.status === 'running' || phase.status === 'paused')
    ? els.timeDisplay.textContent + ' — ' + BASE_TITLE
    : BASE_TITLE;
}

/** Green/amber/red urgency state for countdown-family modes, driven off
    configurable percent-of-total thresholds (prefs.display.amberPct/redPct).
    Colour is reinforced with a text badge (not colour alone) for colour-blind
    and grayscale-projector legibility — see the .urgency-badge CSS. */
function updateUrgency(fraction) {
  if (!els.ringWrap) return;
  if (fraction == null) { delete els.ringWrap.dataset.urgency; els.urgencyBadge.textContent = ''; return; }
  const redFrac = Math.max(0, (prefs.display.redPct || 0) / 100);
  const amberFrac = Math.max(redFrac, (prefs.display.amberPct || 0) / 100);
  let state = 'good';
  if (fraction <= redFrac) state = 'critical';
  else if (fraction <= amberFrac) state = 'warn';
  els.ringWrap.dataset.urgency = state;
  els.urgencyBadge.textContent = state === 'critical' ? '⏰ Almost time' : state === 'warn' ? '⚠ Wrapping up' : '';
}

let wakeLock = null;

/** Requests a screen wake lock while a timer runs — a projector laptop
    dimming or sleeping thirty seconds before the end is the single most
    annoying failure this tool can have. Silently no-ops where unsupported
    or refused (e.g. low battery); nothing here depends on it succeeding. */
async function acquireWakeLock() {
  if (!('wakeLock' in navigator) || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch (e) { /* denied, unsupported, or battery saver — timer still works */ }
}

function releaseWakeLock() {
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}

// The wake lock is released by the browser whenever the tab is hidden, even
// if the timer keeps running underneath — re-request it on return so a
// teacher who alt-tabbed away and back still gets a screen that stays awake.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (phase.status === 'running' || (board && board.isBusy()))) acquireWakeLock();
});

/** Read-only snapshot of what's currently on screen, for the "mirror to a
    device" feature (see the inline script at the bottom of the page) to
    poll and relay over its data channel. Deliberately a pull, not a push —
    the timer's own lifecycle (five modes, each with their own start/pause/
    resume/reset paths) shouldn't need to know a mirror might be listening.
    `running`/`paused` and `mode` also drive the mirrored device's own remote
    -control buttons (see mirror.html) — which of Start/Pause/Resume to show,
    and whether "Next segment" makes sense at all. */
export function getDisplaySnapshot() {
  return {
    text: els.timeDisplay.textContent,
    sub: els.subDisplay.textContent,
    running: phase.status === 'running',
    paused: phase.status === 'paused',
    mode,
  };
}

/** What a remote command's meaning depends on, for the phone remote's step
    (_shared/remote.js, Remote.steps; Devon 2026-12-12: the board enforces the
    step): the mode, idle/running/paused/done, the Agenda segment, the
    round-robin station and whether the board is up. Never the ticking time,
    so a running clock alone does not move the step. */
export function getRemoteStepKey() {
  return [mode, phase.status, phase.segIndex ?? '', phase.station ?? '', board && board.isOpen() ? 'board' : ''].join('|');
}

/** Applies a command sent from the paired phone's remote-control buttons
    (see mirror.html / ct-mirror.js) by calling the exact same functions the
    on-screen Start/Pause/Resume buttons call — this is not a second
    implementation of start/pause/resume, just a second caller of the first
    one. Each branch re-checks the phase status a visible button's own
    hidden/shown state would otherwise have gated, since a remote command
    isn't guaranteed to arrive while the phone's last-known button state
    still matches reality (e.g. two quick taps, or a stale snapshot). A
    no-op in strip mode — the ambient strip is a read-only second window and
    was never the thing being paired with in the first place. */
export function applyRemoteCommand(cmd) {
  // The paired phone mirrors and drives the single timer. While the board is
  // up that timer is hidden, so a command must not start it unseen.
  if (STRIP_MODE || (board && board.isOpen())) return;
  if (cmd === 'start') {
    if (phase.status === 'idle' || phase.status === 'done') onStart();
  } else if (cmd === 'pause') {
    if (phase.status === 'running') onPause();
  } else if (cmd === 'resume') {
    if (phase.status === 'paused') onResume();
  } else if (cmd === 'next') {
    skipAgendaSegment();
  }
}

function updateSubDisplay(text) {
  els.subDisplay.textContent = text;
}

function flashDisplay() {
  els.timeDisplay.classList.remove('flash');
  void els.timeDisplay.offsetWidth; // restart the CSS animation
  els.timeDisplay.classList.add('flash');
}

let zeroFlashTimer = null;

/** Silent alternative/companion to the audio alert — a flashing border over
    the whole screen (so it still reads in fullscreen/projector mode) for
    testing rooms or hearing-impaired students. Opt-in via the "Flash at
    zero" checkbox; off does nothing, matching the pre-existing behavior. */
function startZeroFlash() {
  if (!prefs.sound.flashEnabled || !els.zeroFlashOverlay) return;
  els.zeroFlashOverlay.classList.add('active');
  if (zeroFlashTimer) clearTimeout(zeroFlashTimer);
  zeroFlashTimer = setTimeout(stopZeroFlash, ZERO_FLASH_MS);
}

function stopZeroFlash() {
  if (zeroFlashTimer) { clearTimeout(zeroFlashTimer); zeroFlashTimer = null; }
  if (els.zeroFlashOverlay) els.zeroFlashOverlay.classList.remove('active');
}

function renderLaps() {
  els.swLaps.innerHTML = phase.laps
    .map((ms, i) => `<li>Lap ${phase.laps.length - i}: ${formatTime(ms)}</li>`)
    .join('');
}

/** Countdown mode can target a wall-clock time ("Until 10:42") instead of a
    duration. Always resolves to the next occurrence of that time-of-day, so
    setting "Until 08:00" at 8:05am correctly means tomorrow, not a negative
    countdown. */
function getCountdownUntilMs() {
  const t = prefs.countdown.untilTime;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t || '')) return 0;
  const [h, m] = t.split(':').map(Number);
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return target.getTime() - now.getTime();
}

function getConfiguredMs(m) {
  if (m === 'countdown' && prefs.countdown.untilEnabled) return getCountdownUntilMs();
  const p = prefs[m];
  return ((p.minutes || 0) * 60 + (p.seconds || 0)) * 1000;
}

function getAgendaSegmentMs(seg) {
  return ((seg.minutes || 0) * 60 + (seg.seconds || 0)) * 1000;
}

function agendaTotalMs(segments) {
  return segments.reduce((sum, s) => sum + getAgendaSegmentMs(s), 0);
}

function setButtonsIdle() {
  els.startBtn.hidden = false;
  els.pauseBtn.hidden = true;
  els.resumeBtn.hidden = true;
  els.panelDisableTarget.classList.remove('panel-disabled');
}

function setButtonsRunning() {
  els.startBtn.hidden = true;
  els.pauseBtn.hidden = false;
  els.resumeBtn.hidden = true;
  els.panelDisableTarget.classList.add('panel-disabled');
}

function setButtonsPaused() {
  els.startBtn.hidden = true;
  els.pauseBtn.hidden = true;
  els.resumeBtn.hidden = false;
}

function disableOtherTabs(disable) {
  els.tabs.forEach(btn => {
    if (btn.dataset.mode !== mode) btn.disabled = disable;
  });
}

function showPanel(m) {
  els.panels.forEach(p => { p.hidden = p.dataset.panel !== m; });
}

function updateTabsUI() {
  els.tabs.forEach(btn => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

function startTicking() {
  if (timerId) return;
  timerId = setInterval(tick, 100);
}

function stopTicking() {
  if (timerId) { clearInterval(timerId); timerId = null; }
}

/** Keeps `ct_running_v1` in sync with `phase` so a reload/tab-close mid
    countdown can pick back up — see tryRestoreRunning() in init(). Cheap to
    call after every state transition since it's just a JSON write. */
function syncRunningPersistence() {
  if (phase.status === 'running' || phase.status === 'paused') saveRunning(mode, phase);
  else clearRunning();
}

function setAgendaCurrent(segments, idx) {
  els.agendaCurrent.textContent = (segments && segments[idx]) ? segments[idx].name : '';
}

function agendaNextText(segments, idx) {
  const next = segments && segments[idx + 1];
  return next ? `Next: ${next.name}` : 'Last segment';
}

function displayEndMessage() {
  return (prefs.display.endMessage || '').trim();
}

/** Slim whole-period progress bar for Agenda mode — `elapsedInCurrentMs` is
    how far into the *current* segment we are; combined with segments already
    completed (phase.agendaElapsedBase) that gives progress across the whole
    chained run, independent of how long any one segment is. */
function updateAgendaBar(elapsedInCurrentMs) {
  if (!els.agendaBar) return;
  if (mode !== 'agenda' || !phase.agendaTotalMs) { els.agendaBar.hidden = true; return; }
  els.agendaBar.hidden = false;
  const done = phase.agendaElapsedBase + Math.min(Math.max(0, elapsedInCurrentMs), phase.totalMs || 0);
  const frac = phase.agendaTotalMs > 0 ? Math.min(1, done / phase.agendaTotalMs) : 0;
  els.agendaBarFill.style.width = (frac * 100) + '%';
}

function resetPhaseForMode() {
  stopZeroFlash();
  releaseWakeLock();
  phase = { status: 'idle', laps: [] };
  els.agendaCurrent.hidden = mode !== 'agenda';
  els.subDisplay.classList.remove('end-message');
  if (mode !== 'agenda') { els.agendaBar.hidden = true; }
  // Random Interval hides its numeric countdown so the cue is a genuine
  // surprise — the progress ring draining toward empty would leak the same
  // information visually, so it stays hidden right alongside the numbers.
  setRingVisible(mode !== 'stopwatch' && mode !== 'random');
  if (mode === 'agenda') {
    const segments = (prefs.agenda.segments || []).map(s => ({ ...s }));
    phase.segments = segments;
    phase.segIndex = 0;
    phase.agendaTotalMs = agendaTotalMs(segments);
    phase.agendaElapsedBase = 0;
    phase.totalMs = segments.length ? getAgendaSegmentMs(segments[0]) : 0;
    setAgendaCurrent(segments, 0);
    updateSubDisplay(segments.length ? agendaNextText(segments, 0) : 'Add at least one segment to begin.');
    paint(phase.totalMs, phase.totalMs > 0 ? 1 : 0);
    updateUrgency(phase.totalMs > 0 ? 1 : null);
    updateAgendaBar(0);
  } else if (COUNTDOWN_LIKE.has(mode)) {
    phase.totalMs = getConfiguredMs(mode === 'roundrobin' ? 'roundrobin' : mode);
    if (mode === 'roundrobin') {
      phase.stations = prefs.roundrobin.stations;
      phase.station = 1;
      phase.loop = prefs.roundrobin.loop;
      updateSubDisplay(`Station 1 of ${phase.stations}`);
    } else if (mode === 'countdown' && prefs.countdown.untilEnabled) {
      updateSubDisplay(prefs.countdown.untilTime ? `Until ${prefs.countdown.untilTime}` : '');
    } else {
      updateSubDisplay('');
    }
    paint(phase.totalMs, phase.totalMs > 0 ? 1 : 0);
    updateUrgency(phase.totalMs > 0 ? 1 : null);
  } else if (mode === 'random') {
    phase.elapsedBase = 0;
    updateSubDisplay('');
    paint(0, 1);
    updateUrgency(null);
  } else if (mode === 'stopwatch') {
    phase.elapsedBase = 0;
    updateSubDisplay('');
    paint(0, null);
    renderLaps();
    updateUrgency(null);
  }
  setButtonsIdle();
  syncRunningPersistence();
}

function switchMode(newMode) {
  if (phase.status === 'running' || phase.status === 'paused') return;
  mode = newMode;
  prefs = save({ activeTab: mode });
  updateTabsUI();
  showPanel(mode);
  resetPhaseForMode();
}

/** Enters overtime instead of stopping: `phase.status` stays 'running' so
    ticking, pause/resume, and the disabled other-tabs state all keep working
    unchanged — tick() just switches to painting `now - endAt` once it sees
    `phase.overtimeStarted`. Reset is the only way out. Not offered for
    Round-Robin (which segment would even be "over"?) or non-final Agenda
    segments (those advance instead — see onPhaseZero). */
function beginOvertime() {
  phase.overtimeStarted = true;
  const fallback = mode === 'transition' ? "Time's up — let's move on!" : "Time's up!";
  updateSubDisplay(displayEndMessage() || fallback);
  els.subDisplay.classList.add('end-message');
  syncRunningPersistence();
}

/** Moves Agenda mode from its current segment to `nextIndex` — shared by
    onPhaseZero()'s natural "this segment's clock hit zero" path and
    skipAgendaSegment()'s manual "advance early" path (the mirrored remote's
    "Next segment" button), so there is exactly one place that knows how to
    change segments. Handles running and paused the same way onPause()/
    onResume() do: a fresh `endAt` while running, or a fresh
    `remainingAtPause` while paused, so a paused-then-resumed timer picks up
    the *new* segment's full duration rather than whatever was left of the
    old one. Repaints immediately rather than waiting for the next tick,
    since a paused advance has no running tick loop to do that for it. */
function goToAgendaSegment(nextIndex) {
  const seg = phase.segments[nextIndex];
  phase.agendaElapsedBase += phase.totalMs;
  phase.segIndex = nextIndex;
  phase.totalMs = getAgendaSegmentMs(seg);
  if (phase.status === 'paused') {
    Engine.holdFull(phase);
  } else {
    Engine.begin(phase, phase.totalMs, Date.now());
  }
  setAgendaCurrent(phase.segments, nextIndex);
  updateSubDisplay(agendaNextText(phase.segments, nextIndex));
  updateAgendaBar(0);
  paint(phase.totalMs, phase.totalMs > 0 ? 1 : 0);
  updateUrgency(phase.totalMs > 0 ? 1 : null);
  syncRunningPersistence();
}

/** "Next segment" from the mirrored remote — advances Agenda mode early
    instead of waiting for the current segment's clock to reach zero. Goes
    through the same goToAgendaSegment() the natural end-of-segment path
    uses; unlike that path, this doesn't play the end-of-segment sound/flash,
    since nothing actually ended, it was skipped. No-op outside Agenda mode,
    when nothing is running or paused, or already on the last segment
    (matching onPhaseZero, which stops auto-advancing there too — overtime/
    completion is a distinct state this button doesn't reach into). */
function skipAgendaSegment() {
  if (mode !== 'agenda') return;
  if (phase.status !== 'running' && phase.status !== 'paused') return;
  if (!phase.segments || phase.segIndex >= phase.segments.length - 1) return;
  goToAgendaSegment(phase.segIndex + 1);
}

function onPhaseZero() {
  Sounds.play(prefs.sound.choice, effectiveVolume());
  flashDisplay();
  startZeroFlash();
  if (mode === 'roundrobin') {
    if (phase.station < phase.stations) {
      phase.station += 1;
      Engine.begin(phase, getConfiguredMs('roundrobin'), Date.now());
      updateSubDisplay(`Station ${phase.station} of ${phase.stations}`);
      syncRunningPersistence();
      return;
    }
    if (phase.loop) {
      phase.station = 1;
      Engine.begin(phase, getConfiguredMs('roundrobin'), Date.now());
      updateSubDisplay(`Station 1 of ${phase.stations}`);
      syncRunningPersistence();
      return;
    }
    updateSubDisplay('All stations complete!');
  } else if (mode === 'agenda') {
    if (phase.segIndex < phase.segments.length - 1) {
      goToAgendaSegment(phase.segIndex + 1);
      return;
    }
    phase.agendaElapsedBase += phase.totalMs;
    updateAgendaBar(0);
    if (prefs.display.overtimeEnabled) { beginOvertime(); return; }
    updateSubDisplay(displayEndMessage() || 'Agenda complete!');
    els.subDisplay.classList.add('end-message');
  } else if (mode === 'countdown' || mode === 'transition') {
    if (prefs.display.overtimeEnabled) { beginOvertime(); return; }
    updateSubDisplay(displayEndMessage() || (mode === 'transition' ? "Time's up — let's move on!" : "Time's up!"));
    els.subDisplay.classList.add('end-message');
  }
  phase.status = 'done';
  stopTicking();
  disableOtherTabs(false);
  releaseWakeLock();
  paint(0, 0);
  updateUrgency(null);
  setButtonsIdle();
  syncRunningPersistence();
}

function onRandomFire() {
  Sounds.play(prefs.sound.choice, effectiveVolume());
  flashDisplay();
  startZeroFlash();
  const firedAt = phase.targetMs;
  phase.status = 'done';
  stopTicking();
  disableOtherTabs(false);
  paint(firedAt, 0);
  updateSubDisplay(`Triggered at ${formatTime(firedAt)}`);
  setButtonsIdle();
  syncRunningPersistence();
}

function paintOvertime(overMs) {
  els.timeDisplay.textContent = '+' + formatTime(overMs);
  setRing(1);
  updateUrgency(0);
  updateTabTitle();
}

function tick() {
  const now = Date.now();
  if (COUNTDOWN_LIKE.has(mode)) {
    if (phase.overtimeStarted) { paintOvertime(Engine.over(phase, now, true)); return; }
    if (Engine.isZero(phase, now)) { onPhaseZero(); return; }
    const remaining = Engine.remaining(phase, now);
    paint(remaining, phase.totalMs > 0 ? remaining / phase.totalMs : 0);
    updateUrgency(phase.totalMs > 0 ? remaining / phase.totalMs : 1);
    if (mode === 'agenda') updateAgendaBar(phase.totalMs - remaining);
  } else if (mode === 'random') {
    const elapsed = now - phase.startAt + phase.elapsedBase;
    if (elapsed >= phase.targetMs) { onRandomFire(); return; }
    paint(elapsed, 1 - Math.min(1, elapsed / phase.maxMs));
  } else if (mode === 'stopwatch') {
    const elapsed = now - phase.startAt + phase.elapsedBase;
    paint(elapsed, null);
  }
}

function onStart() {
  stopZeroFlash();
  Sounds.unlock();
  els.subDisplay.classList.remove('end-message');
  if (mode === 'countdown' || mode === 'transition') {
    phase.totalMs = getConfiguredMs(mode);
    if (phase.totalMs <= 0) return;
    Engine.begin(phase, phase.totalMs, Date.now());
    if (mode === 'countdown' && prefs.countdown.untilEnabled) {
      updateSubDisplay(`Until ${prefs.countdown.untilTime}`);
    }
  } else if (mode === 'roundrobin') {
    phase.stations = prefs.roundrobin.stations;
    phase.loop = prefs.roundrobin.loop;
    phase.station = 1;
    phase.totalMs = getConfiguredMs('roundrobin');
    if (phase.totalMs <= 0) return;
    Engine.begin(phase, phase.totalMs, Date.now());
    updateSubDisplay(`Station 1 of ${phase.stations}`);
  } else if (mode === 'agenda') {
    const segments = (prefs.agenda.segments || []).map(s => ({ ...s }));
    if (!segments.length) return;
    phase.segments = segments;
    phase.segIndex = 0;
    phase.agendaTotalMs = agendaTotalMs(segments);
    phase.agendaElapsedBase = 0;
    phase.totalMs = getAgendaSegmentMs(segments[0]);
    if (phase.totalMs <= 0) return;
    Engine.begin(phase, phase.totalMs, Date.now());
    setAgendaCurrent(segments, 0);
    updateSubDisplay(agendaNextText(segments, 0));
    updateAgendaBar(0);
  } else if (mode === 'random') {
    const lo = Math.min(prefs.random.minMinutes, prefs.random.maxMinutes);
    const hi = Math.max(prefs.random.minMinutes, prefs.random.maxMinutes);
    phase.targetMs = (lo + Math.random() * (hi - lo)) * 60000;
    phase.maxMs = Math.max(hi, 0.01) * 60000;
    phase.startAt = Date.now();
    phase.elapsedBase = 0;
    updateSubDisplay('Watching for the random cue…');
  } else if (mode === 'stopwatch') {
    phase.startAt = Date.now();
    phase.elapsedBase = phase.elapsedBase || 0;
  }
  phase.status = 'running';
  setButtonsRunning();
  disableOtherTabs(true);
  startTicking();
  acquireWakeLock();
  syncRunningPersistence();
}

function startPreset(modeKey, minutes, seconds) {
  prefs = save({ [modeKey]: { minutes, seconds } });
  const inputs = modeKey === 'transition' ? [els.trMinutes, els.trSeconds] : [els.cdMinutes, els.cdSeconds];
  inputs[0].value = minutes;
  inputs[1].value = seconds;
  if (phase.status === 'idle' || phase.status === 'done') {
    resetPhaseForMode();
    onStart();
  }
}

function onPause() {
  phase.status = 'paused';
  stopTicking();
  releaseWakeLock();
  if (COUNTDOWN_LIKE.has(mode)) {
    Engine.pause(phase, Date.now());
  } else {
    phase.elapsedBase = (phase.elapsedBase || 0) + (Date.now() - phase.startAt);
  }
  setButtonsPaused();
  syncRunningPersistence();
}

function onResume() {
  Sounds.unlock();
  if (COUNTDOWN_LIKE.has(mode)) {
    Engine.resume(phase, Date.now());
  } else {
    phase.startAt = Date.now();
  }
  phase.status = 'running';
  setButtonsRunning();
  startTicking();
  acquireWakeLock();
  syncRunningPersistence();
}

function onReset() {
  stopTicking();
  disableOtherTabs(false);
  resetPhaseForMode();
}

function bindNumberInput(input, modeKey, field, max) {
  input.addEventListener('change', () => {
    const v = Math.max(0, Math.min(max, Math.floor(Number(input.value)) || 0));
    input.value = v;
    prefs = save({ [modeKey]: { ...prefs[modeKey], [field]: v } });
    if (phase.status === 'idle' && mode === modeKey) resetPhaseForMode();
  });
}

function initTabs() {
  els.tabs.forEach(btn => btn.addEventListener('click', () => switchMode(btn.dataset.mode)));
  updateTabsUI();
  showPanel(mode);
}

function renderCustomPresets() {
  const list = prefs.customPresets || [];
  els.cdCustomPresets.innerHTML = list.map((p, i) => `
    <span class="custom-preset-chip">
      <button type="button" class="cd-custom-load" data-i="${i}"${p.color ? ` style="border-color:${p.color}"` : ''}>${p.icon ? escapeHtmlCT(p.icon) + ' ' : ''}${escapeHtmlCT(p.name)} (${p.minutes}:${String(p.seconds).padStart(2, '0')})</button>
      <button type="button" class="cd-custom-del" data-i="${i}" aria-label="Delete preset ${escapeHtmlCT(p.name)}">&times;</button>
    </span>
  `).join('');
  els.cdCustomPresets.querySelectorAll('.cd-custom-load').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = list[Number(btn.dataset.i)];
      if (!p) return;
      els.cdMinutes.value = p.minutes;
      els.cdSeconds.value = p.seconds;
      prefs = save({ countdown: { minutes: p.minutes, seconds: p.seconds } });
      if (phase.status === 'idle' && mode === 'countdown') resetPhaseForMode();
    });
  });
  els.cdCustomPresets.querySelectorAll('.cd-custom-del').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = list.filter((_, i) => i !== Number(btn.dataset.i));
      prefs = save({ customPresets: next });
      renderCustomPresets();
    });
  });
}

/** Fires custom preset N (1-indexed) immediately — the "1-9 to fire saved
    presets" keyboard shortcut. Only wired up for Countdown, where presets
    live. */
function firePresetByIndex(n) {
  const p = (prefs.customPresets || [])[n - 1];
  if (!p || mode !== 'countdown' || (phase.status !== 'idle' && phase.status !== 'done')) return;
  els.cdMinutes.value = p.minutes;
  els.cdSeconds.value = p.seconds;
  prefs = save({ countdown: { minutes: p.minutes, seconds: p.seconds } });
  resetPhaseForMode();
  onStart();
}

function escapeHtmlCT(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function refreshCountdownUntilUI() {
  const on = els.cdUntilToggle.checked;
  els.cdDurationFields.hidden = on;
  els.cdUntilRow.hidden = !on;
}

function initCountdownPanel() {
  els.cdMinutes.value = prefs.countdown.minutes;
  els.cdSeconds.value = prefs.countdown.seconds;
  bindNumberInput(els.cdMinutes, 'countdown', 'minutes', 180);
  bindNumberInput(els.cdSeconds, 'countdown', 'seconds', 59);
  document.querySelectorAll('.cd-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const min = Number(btn.dataset.min);
      els.cdMinutes.value = min;
      els.cdSeconds.value = 0;
      prefs = save({ countdown: { minutes: min, seconds: 0 } });
      if (phase.status === 'idle' && mode === 'countdown') resetPhaseForMode();
    });
  });
  renderCustomPresets();
  els.presetIconRow.innerHTML = PRESET_ICONS.map(ic => `<button type="button" class="preset-icon-btn" data-icon="${ic}">${ic}</button>`).join('');
  els.presetIconRow.querySelectorAll('.preset-icon-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      els.cdPresetIcon.value = btn.dataset.icon;
      els.presetIconRow.querySelectorAll('.preset-icon-btn').forEach(b => b.classList.toggle('selected', b === btn));
    });
  });
  els.cdSavePreset.addEventListener('click', () => {
    const name = els.cdPresetName.value.trim();
    if (!name) { els.cdPresetName.focus(); return; }
    const minutes = Math.max(0, Math.min(180, Math.floor(Number(els.cdMinutes.value)) || 0));
    const seconds = Math.max(0, Math.min(59, Math.floor(Number(els.cdSeconds.value)) || 0));
    if (minutes === 0 && seconds === 0) return;
    const next = (prefs.customPresets || []).filter(p => p.name !== name);
    next.push({ name, minutes, seconds, icon: els.cdPresetIcon.value.trim(), color: els.cdPresetColor.value });
    prefs = save({ customPresets: next });
    els.cdPresetName.value = '';
    els.cdPresetIcon.value = '';
    els.presetIconRow.querySelectorAll('.preset-icon-btn').forEach(b => b.classList.remove('selected'));
    renderCustomPresets();
  });

  els.cdUntilToggle.checked = prefs.countdown.untilEnabled;
  els.cdUntilTime.value = prefs.countdown.untilTime;
  refreshCountdownUntilUI();
  els.cdUntilToggle.addEventListener('change', () => {
    prefs = save({ countdown: { ...prefs.countdown, untilEnabled: els.cdUntilToggle.checked } });
    refreshCountdownUntilUI();
    if (phase.status === 'idle' && mode === 'countdown') resetPhaseForMode();
  });
  els.cdUntilTime.addEventListener('change', () => {
    prefs = save({ countdown: { ...prefs.countdown, untilTime: els.cdUntilTime.value } });
    if (phase.status === 'idle' && mode === 'countdown') resetPhaseForMode();
  });
}

/* "Rest of this period" (Path 9 P3). The bell schedule is 032 School Calendar's,
   read through _shared/school-day.js (window.SchoolDay, a classic script the page
   loads before this module) and nothing else; this page never writes it. The row
   is made only while a calendar is saved on the device, so without one the
   Countdown card is the markup it always was. The button counts down to the end
   of the period in progress, through the card's own "until" setting, and works
   only while a period is in progress; the line beside it says why when it does not.
   A half day reads its own schedule, because school-day.js picks it. */
function clockWords(hm) {
  const [h, m] = hm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function periodOffer(now) {
  const SD = window.SchoolDay;
  const cal = SD ? SD.read(localStorage) : null;
  if (!cal) return null;
  const t = SD.today(cal, now || new Date());
  const at = t.at;
  let note = '';
  if (at.state === 'in') note = `${at.period.label} ends at ${clockWords(at.period.end)} (${at.minutesLeft} min left).`;
  else if (at.state === 'between') note = `Passing time. ${at.next.label} starts at ${clockWords(at.next.start)}.`;
  else if (at.state === 'before') note = `School starts at ${clockWords(at.next.start)} (${at.next.label}).`;
  else if (at.state === 'after') note = 'The last period has ended.';
  else if (at.state === 'noschedule') note = 'No bell schedule for today in the School Calendar.';
  const day = SD.describe(cal, t.day);
  return { can: at.state === 'in', end: at.state === 'in' ? at.period.end : null, text: note ? `${day}. ${note}` : `${day}.` };
}

function renderPeriodOffer() {
  const o = periodOffer();
  let row = document.getElementById('cdPeriodRow');
  if (!o) { if (row) row.remove(); return; }
  if (!row) {
    row = document.createElement('div');
    row.id = 'cdPeriodRow';
    row.className = 'period-offer';
    row.innerHTML = '<button type="button" id="cdRestOfPeriod" aria-describedby="cdPeriodNote">Rest of this period</button>' +
      '<span id="cdPeriodNote" class="period-note"></span>';
    els.cdUntilToggle.closest('.checkbox-row').before(row);
    row.querySelector('#cdRestOfPeriod').addEventListener('click', startRestOfPeriod);
  }
  row.querySelector('#cdRestOfPeriod').disabled = !o.can;
  row.querySelector('#cdPeriodNote').textContent = o.text;
}

function startRestOfPeriod() {
  const o = periodOffer();
  renderPeriodOffer();
  if (!o || !o.can || mode !== 'countdown') return;
  if (phase.status !== 'idle' && phase.status !== 'done') return;
  prefs = save({ countdown: { ...prefs.countdown, untilEnabled: true, untilTime: o.end } });
  els.cdUntilToggle.checked = true;
  els.cdUntilTime.value = o.end;
  refreshCountdownUntilUI();
  resetPhaseForMode();
  onStart();
}

function initPeriodOffer() {
  renderPeriodOffer();
  setInterval(renderPeriodOffer, 15000);
  window.addEventListener('storage', (e) => {
    if (e.key === null || (window.SchoolDay && e.key === window.SchoolDay.KEY)) renderPeriodOffer();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderPeriodOffer(); });
}

function initTransitionPanel() {
  els.trMinutes.value = prefs.transition.minutes;
  els.trSeconds.value = prefs.transition.seconds;
  bindNumberInput(els.trMinutes, 'transition', 'minutes', 60);
  bindNumberInput(els.trSeconds, 'transition', 'seconds', 59);
  document.querySelectorAll('.tr-preset').forEach(btn => {
    btn.addEventListener('click', () => startPreset('transition', Number(btn.dataset.min), 0));
  });
  els.trCustomStart.addEventListener('click', () => {
    if (mode === 'transition' && phase.status === 'idle') onStart();
  });
}

function initRandomPanel() {
  els.rndMin.value = prefs.random.minMinutes;
  els.rndMax.value = prefs.random.maxMinutes;
  bindNumberInput(els.rndMin, 'random', 'minMinutes', 120);
  bindNumberInput(els.rndMax, 'random', 'maxMinutes', 120);
}

function initStopwatchPanel() {
  els.swLap.addEventListener('click', () => {
    if (phase.status !== 'running') return;
    const elapsed = Date.now() - phase.startAt + phase.elapsedBase;
    phase.laps.unshift(elapsed);
    renderLaps();
    syncRunningPersistence();
  });
}

function initRoundrobinPanel() {
  els.rrMinutes.value = prefs.roundrobin.minutes;
  els.rrSeconds.value = prefs.roundrobin.seconds;
  els.rrStations.value = prefs.roundrobin.stations;
  els.rrLoop.checked = prefs.roundrobin.loop;
  bindNumberInput(els.rrMinutes, 'roundrobin', 'minutes', 60);
  bindNumberInput(els.rrSeconds, 'roundrobin', 'seconds', 59);
  bindNumberInput(els.rrStations, 'roundrobin', 'stations', 20);
  els.rrLoop.addEventListener('change', () => {
    prefs = save({ roundrobin: { ...prefs.roundrobin, loop: els.rrLoop.checked } });
  });
}

function renderAgendaSegments() {
  const segs = prefs.agenda.segments || [];
  els.agendaSegList.innerHTML = segs.map((s, i) => `
    <li class="agenda-seg-row">
      <input type="text" class="agenda-seg-name" data-i="${i}" value="${escapeHtmlCT(s.name)}" maxlength="40" aria-label="Segment ${i + 1} name">
      <input type="number" class="agenda-seg-min num-input" data-i="${i}" value="${s.minutes}" min="0" max="180" aria-label="Segment ${i + 1} minutes">
      <span class="field-sep">:</span>
      <input type="number" class="agenda-seg-sec num-input" data-i="${i}" value="${s.seconds}" min="0" max="59" aria-label="Segment ${i + 1} seconds">
      <button type="button" class="agenda-seg-up" data-i="${i}" aria-label="Move segment ${i + 1} up" ${i === 0 ? 'disabled' : ''}>&uarr;</button>
      <button type="button" class="agenda-seg-down" data-i="${i}" aria-label="Move segment ${i + 1} down" ${i === segs.length - 1 ? 'disabled' : ''}>&darr;</button>
      <button type="button" class="agenda-seg-del" data-i="${i}" aria-label="Delete segment ${i + 1}">&times;</button>
    </li>
  `).join('');
  els.agendaTotal.textContent = segs.length ? `Total: ${formatTime(agendaTotalMs(segs))}` : 'No segments yet — add one below.';

  function patchAndMaybeRerender(next, needsRerender) {
    prefs = save({ agenda: { segments: next } });
    if (needsRerender) renderAgendaSegments();
    if (phase.status === 'idle' && mode === 'agenda') resetPhaseForMode();
  }

  // Field edits (name/minutes/seconds) don't trigger a rerender, so each one
  // reads prefs.agenda.segments fresh at event time rather than closing over
  // the `segs` snapshot from the last render — otherwise two quick edits to
  // different fields would silently clobber each other.
  els.agendaSegList.querySelectorAll('.agenda-seg-name').forEach(inp => {
    inp.addEventListener('change', () => {
      const next = (prefs.agenda.segments || []).map((s, j) => j === Number(inp.dataset.i) ? { ...s, name: inp.value.trim().slice(0, 40) || 'Segment' } : s);
      patchAndMaybeRerender(next, false);
    });
  });
  els.agendaSegList.querySelectorAll('.agenda-seg-min').forEach(inp => {
    inp.addEventListener('change', () => {
      const v = Math.max(0, Math.min(180, Math.floor(Number(inp.value)) || 0));
      const next = (prefs.agenda.segments || []).map((s, j) => j === Number(inp.dataset.i) ? { ...s, minutes: v } : s);
      patchAndMaybeRerender(next, false);
    });
  });
  els.agendaSegList.querySelectorAll('.agenda-seg-sec').forEach(inp => {
    inp.addEventListener('change', () => {
      const v = Math.max(0, Math.min(59, Math.floor(Number(inp.value)) || 0));
      const next = (prefs.agenda.segments || []).map((s, j) => j === Number(inp.dataset.i) ? { ...s, seconds: v } : s);
      patchAndMaybeRerender(next, false);
    });
  });
  els.agendaSegList.querySelectorAll('.agenda-seg-del').forEach(btn => {
    btn.addEventListener('click', () => patchAndMaybeRerender(segs.filter((_, j) => j !== Number(btn.dataset.i)), true));
  });
  els.agendaSegList.querySelectorAll('.agenda-seg-up').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.i);
      if (i === 0) return;
      const next = segs.slice();
      [next[i - 1], next[i]] = [next[i], next[i - 1]];
      patchAndMaybeRerender(next, true);
    });
  });
  els.agendaSegList.querySelectorAll('.agenda-seg-down').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.i);
      if (i === segs.length - 1) return;
      const next = segs.slice();
      [next[i + 1], next[i]] = [next[i], next[i + 1]];
      patchAndMaybeRerender(next, true);
    });
  });
}

function initAgendaPanel() {
  renderAgendaSegments();
  els.agendaAddSeg.addEventListener('click', () => {
    const segs = prefs.agenda.segments || [];
    if (segs.length >= MAX_AGENDA_SEGMENTS) return;
    const next = segs.concat([{ name: `Segment ${segs.length + 1}`, minutes: 5, seconds: 0 }]);
    prefs = save({ agenda: { segments: next } });
    renderAgendaSegments();
    if (phase.status === 'idle' && mode === 'agenda') resetPhaseForMode();
  });
}

function initSoundPanel() {
  els.soundChoice.value = prefs.sound.choice;
  els.soundVolume.value = prefs.sound.volume;
  els.soundMute.checked = prefs.sound.muted;
  els.flashZero.checked = prefs.sound.flashEnabled;
  els.soundChoice.addEventListener('change', () => {
    soundMessage('');
    if (els.soundChoice.value === 'file' && !prefs.sound.file) {
      // Nothing kept yet: the choice is saved once a file has been stored.
      paintSoundFile();
      soundMessage('Choose an audio file of up to 1 MB and 20 seconds. It stays in this browser only. Until then the alert stays “' + choiceLabel(prefs.sound.choice) + '”.');
      return;
    }
    prefs = save({ sound: { ...prefs.sound, choice: els.soundChoice.value } });
    paintSoundFile();
    Sounds.unlock();
    Sounds.play(prefs.sound.choice, effectiveVolume());
  });
  initSoundFile();
  els.soundVolume.addEventListener('input', () => {
    prefs = save({ sound: { ...prefs.sound, volume: Number(els.soundVolume.value) } });
  });
  els.soundVolume.addEventListener('change', () => {
    Sounds.unlock();
    Sounds.play(prefs.sound.choice, effectiveVolume());
  });
  els.soundMute.addEventListener('change', () => {
    prefs = save({ sound: { ...prefs.sound, muted: els.soundMute.checked } });
  });
  els.flashZero.addEventListener('change', () => {
    prefs = save({ sound: { ...prefs.sound, flashEnabled: els.flashZero.checked } });
    if (!els.flashZero.checked) stopZeroFlash();
  });
  els.soundTest.addEventListener('click', () => {
    Sounds.unlock();
    Sounds.play(prefs.sound.choice, effectiveVolume());
  });
}

/* ---- the teacher's own sound file (G14) ----------------------------------
   The audio is a blob in IndexedDB through _shared/media-db.js (gvb-media,
   namespace 'ct-sounds', id 'alert'); ct_prefs holds only { name, size } as
   sound.file, written once a file is kept. Nothing leaves the browser. */
const SOUND_FILE_ID = 'alert';
let soundStore = null;

function soundFileStore() {
  if (!soundStore && window.MediaDB) soundStore = window.MediaDB.store({ ns: 'ct-sounds' });
  return soundStore;
}

function soundMessage(text, isErr) {
  if (!els.soundFileMsg) return;
  els.soundFileMsg.textContent = text;
  els.soundFileMsg.classList.toggle('is-err', !!isErr);
}

function paintSoundFile() {
  if (!els.soundFileRow) return;
  const f = prefs.sound.file;
  els.soundFileRow.hidden = els.soundChoice.value !== 'file';
  els.soundFileName.textContent = f ? f.name : 'No file chosen';
  els.soundFileChoose.textContent = f ? 'Choose a different file…' : 'Choose a sound file…';
  els.soundFileForget.hidden = !f;
}

function choiceLabel(value) {
  const o = Array.from(els.soundChoice.options).find((x) => x.value === value);
  return o ? o.textContent : value;
}

/** What the alert is now, by name: the kept file's own name when it is the file. */
function currentSoundName() {
  return prefs.sound.choice === 'file' && prefs.sound.file ? prefs.sound.file.name : choiceLabel(prefs.sound.choice);
}

/** Refuses a file with a message and puts the menu back on the saved choice. */
function refuseSoundFile(text) {
  els.soundChoice.value = prefs.sound.choice;
  paintSoundFile();
  soundMessage(text + ' The alert stays “' + currentSoundName() + '”.', true);
}

async function keepSoundFile(file) {
  // rounded up, so a file just over the limit never reads as "1.0 MB"
  const mb = (n) => (Math.ceil(n / 104857.6) / 10).toFixed(1);
  if (file.type && !/^audio\//.test(file.type)) { refuseSoundFile('“' + file.name + '” is not an audio file.'); return; }
  if (file.size > Sounds.FILE_MAX_BYTES) { refuseSoundFile('“' + file.name + '” is ' + mb(file.size) + ' MB; the limit is 1 MB.'); return; }
  Sounds.unlock();
  let buffer;
  try { buffer = await Sounds.decode(file); } catch (e) {
    refuseSoundFile('“' + file.name + '” could not be played in this browser, so it was not kept.');
    return;
  }
  if (buffer.duration > Sounds.FILE_MAX_SECONDS + 0.5) {
    refuseSoundFile('“' + file.name + '” is ' + Math.round(buffer.duration) + ' seconds long; the limit is 20 seconds.');
    return;
  }
  const store = soundFileStore();
  if (!store) { refuseSoundFile('This browser cannot keep a file for this page.'); return; }
  try {
    await store.put(SOUND_FILE_ID, file, { name: file.name, from: 'Classroom Timer' });
  } catch (e) {
    refuseSoundFile('“' + file.name + '” could not be saved in this browser, so it was not kept.');
    return;
  }
  prefs = save({ sound: { ...prefs.sound, choice: 'file', file: { name: file.name, size: file.size } } });
  els.soundChoice.value = 'file';
  wireSoundFile();
  paintSoundFile();
  soundMessage('“' + file.name + '” is your alert sound (' + Math.max(1, Math.round(buffer.duration)) + ' s), kept in this browser only.');
  Sounds.play('file', effectiveVolume());
}

/** Points the 'file' sound at the stored blob again (and forgets any decoded copy). */
function wireSoundFile() {
  Sounds.setFile(() => {
    const store = soundFileStore();
    return store ? store.getBlob(SOUND_FILE_ID) : Promise.resolve(null);
  }, (text) => soundMessage(text, true));
}

function initSoundFile() {
  if (!els.soundFileRow) return;
  wireSoundFile();
  paintSoundFile();
  els.soundFileChoose.addEventListener('click', () => {
    Sounds.unlock();   // inside the click, so decoding the file has a context
    els.soundFileInput.value = '';
    els.soundFileInput.click();
  });
  els.soundFileInput.addEventListener('change', () => {
    const file = els.soundFileInput.files && els.soundFileInput.files[0];
    if (file) keepSoundFile(file);
  });
  els.soundFileForget.addEventListener('click', async () => {
    const store = soundFileStore();
    let removed = !!store;
    if (store) { try { await store.remove(SOUND_FILE_ID); } catch (e) { removed = false; } }
    if (!removed) { soundMessage('The file could not be removed from this browser.', true); return; }
    const wasFile = prefs.sound.choice === 'file';
    const rest = { ...prefs.sound };
    delete rest.file;
    prefs = save({ sound: { ...rest, choice: wasFile ? 'chime' : rest.choice } });
    els.soundChoice.value = prefs.sound.choice;
    wireSoundFile();
    paintSoundFile();
    soundMessage(wasFile ? 'The file is gone from this browser. The alert is “Chime” now.' : 'The file is gone from this browser.');
  });
}

function initDisplayPanel() {
  els.amberPct.value = prefs.display.amberPct;
  els.redPct.value = prefs.display.redPct;
  els.overtimeEnabled.checked = prefs.display.overtimeEnabled;
  els.endMessage.value = prefs.display.endMessage;
  els.amberPct.addEventListener('change', () => {
    const v = Math.max(1, Math.min(90, Math.floor(Number(els.amberPct.value)) || 25));
    els.amberPct.value = v;
    prefs = save({ display: { ...prefs.display, amberPct: v } });
  });
  els.redPct.addEventListener('change', () => {
    const v = Math.max(0, Math.min(90, Math.floor(Number(els.redPct.value)) || 10));
    els.redPct.value = v;
    prefs = save({ display: { ...prefs.display, redPct: v } });
  });
  els.overtimeEnabled.addEventListener('change', () => {
    prefs = save({ display: { ...prefs.display, overtimeEnabled: els.overtimeEnabled.checked } });
    if (board) board.refresh();
  });
  els.endMessage.addEventListener('change', () => {
    prefs = save({ display: { ...prefs.display, endMessage: els.endMessage.value.slice(0, 60) } });
  });
}

function toggleHelpOverlay(show) {
  const willShow = show != null ? show : els.helpOverlay.hidden;
  els.helpOverlay.hidden = !willShow;
}

function initControls() {
  els.startBtn.addEventListener('click', onStart);
  els.pauseBtn.addEventListener('click', onPause);
  els.resumeBtn.addEventListener('click', onResume);
  els.resetBtn.addEventListener('click', onReset);
  els.helpBtn.addEventListener('click', () => toggleHelpOverlay(true));
  els.helpCloseBtn.addEventListener('click', () => toggleHelpOverlay(false));
  els.helpOverlay.addEventListener('mousedown', e => { if (e.target === els.helpOverlay) toggleHelpOverlay(false); });

  window.addEventListener('keydown', e => {
    const tag = document.activeElement && document.activeElement.tagName;
    const typing = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';

    if (e.key === 'Escape' && !els.helpOverlay.hidden) { toggleHelpOverlay(false); return; }
    if (e.key === '?' && !typing) { e.preventDefault(); toggleHelpOverlay(); return; }
    if (typing) return;
    // The board has its own keys (1-4); Space, R and the presets belong to the
    // single timer, which is hidden while the board is up.
    if (board && board.isOpen()) return;

    if (e.code === 'Space') {
      if (tag === 'BUTTON') return;
      e.preventDefault();
      if (phase.status === 'running') onPause();
      else if (phase.status === 'paused') onResume();
      else onStart();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'r') { onReset(); return; }
    if (/^[1-9]$/.test(e.key)) { firePresetByIndex(Number(e.key)); return; }
  });
}

function cacheEls() {
  els.ambientStrip = q('ambientStrip');
  els.ambientLabel = q('ambientLabel');
  els.ambientTime = q('ambientTime');
  els.ambientFill = q('ambientFill');
  els.tabs = Array.from(document.querySelectorAll('.mode-tab'));
  els.panels = Array.from(document.querySelectorAll('.settings-panel'));
  els.panelDisableTarget = q('modeSettings');
  els.timeDisplay = q('timeDisplay');
  els.subDisplay = q('subDisplay');
  els.ringWrap = q('ringWrap');
  els.ringFg = q('ringFg');
  els.startBtn = q('startBtn');
  els.pauseBtn = q('pauseBtn');
  els.resumeBtn = q('resumeBtn');
  els.resetBtn = q('resetBtn');
  els.cdMinutes = q('cdMinutes');
  els.cdSeconds = q('cdSeconds');
  els.cdPresetName = q('cdPresetName');
  els.cdPresetIcon = q('cdPresetIcon');
  els.cdPresetColor = q('cdPresetColor');
  els.presetIconRow = q('presetIconRow');
  els.cdSavePreset = q('cdSavePreset');
  els.cdCustomPresets = q('cdCustomPresets');
  els.cdDurationFields = q('cdDurationFields');
  els.cdUntilToggle = q('cdUntilToggle');
  els.cdUntilRow = q('cdUntilRow');
  els.cdUntilTime = q('cdUntilTime');
  els.trMinutes = q('trMinutes');
  els.trSeconds = q('trSeconds');
  els.trCustomStart = q('trCustomStart');
  els.rndMin = q('rndMin');
  els.rndMax = q('rndMax');
  els.swLap = q('swLap');
  els.swLaps = q('swLaps');
  els.rrMinutes = q('rrMinutes');
  els.rrSeconds = q('rrSeconds');
  els.rrStations = q('rrStations');
  els.rrLoop = q('rrLoop');
  els.agendaSegList = q('agendaSegList');
  els.agendaAddSeg = q('agendaAddSeg');
  els.agendaTotal = q('agendaTotal');
  els.agendaCurrent = q('agendaCurrent');
  els.agendaBar = q('agendaBar');
  els.agendaBarFill = q('agendaBarFill');
  els.soundChoice = q('soundChoice');
  els.soundVolume = q('soundVolume');
  els.soundMute = q('soundMute');
  els.soundTest = q('soundTest');
  els.soundFileRow = q('soundFileRow');
  els.soundFileInput = q('soundFileInput');
  els.soundFileChoose = q('soundFileChoose');
  els.soundFileName = q('soundFileName');
  els.soundFileForget = q('soundFileForget');
  els.soundFileMsg = q('soundFileMsg');
  els.flashZero = q('flashZero');
  els.zeroFlashOverlay = q('zeroFlashOverlay');
  els.urgencyBadge = q('urgencyBadge');
  els.amberPct = q('amberPct');
  els.redPct = q('redPct');
  els.overtimeEnabled = q('overtimeEnabled');
  els.endMessage = q('endMessage');
  els.helpBtn = q('helpBtn');
  els.helpOverlay = q('helpOverlay');
  els.helpCloseBtn = q('helpCloseBtn');
}

/** Paints the display from a restored `phase` without waiting for the next
    tick — subDisplay text isn't part of the persisted phase (it's derived,
    same as resetPhaseForMode() derives it), so it's recomputed here too. */
function renderRestoredDisplay() {
  if (mode === 'agenda') {
    els.agendaCurrent.hidden = false;
    setAgendaCurrent(phase.segments, phase.segIndex);
    updateSubDisplay(phase.segments ? agendaNextText(phase.segments, phase.segIndex) : '');
  }
  if (COUNTDOWN_LIKE.has(mode) && phase.overtimeStarted) {
    els.subDisplay.classList.add('end-message');
    paintOvertime(Engine.over(phase, Date.now(), phase.status === 'running'));
    return;
  }
  if (COUNTDOWN_LIKE.has(mode)) {
    const remaining = phase.status === 'running' ? Engine.remaining(phase, Date.now()) : phase.remainingAtPause;
    paint(remaining, phase.totalMs > 0 ? remaining / phase.totalMs : 0);
    updateUrgency(phase.totalMs > 0 ? remaining / phase.totalMs : 1);
    if (mode === 'roundrobin') updateSubDisplay(`Station ${phase.station} of ${phase.stations}`);
    else if (mode === 'agenda') updateAgendaBar(phase.totalMs - remaining);
    else if (mode === 'countdown' && prefs.countdown.untilEnabled) updateSubDisplay(`Until ${prefs.countdown.untilTime}`);
    else updateSubDisplay('');
  } else if (mode === 'random') {
    const elapsed = phase.status === 'running' ? (Date.now() - phase.startAt + phase.elapsedBase) : phase.elapsedBase;
    paint(elapsed, 1 - Math.min(1, elapsed / phase.maxMs));
    updateSubDisplay('Watching for the random cue…');
  } else if (mode === 'stopwatch') {
    const elapsed = phase.status === 'running' ? (Date.now() - phase.startAt + phase.elapsedBase) : phase.elapsedBase;
    paint(elapsed, null);
  }
}

/** Picks a running/paused timer back up after a reload or tab-close —
    `endAt`/`startAt` are absolute timestamps, so the elapsed real time during
    the reload is already correctly reflected without any adjustment.
    Returns true if it restored something, so init() knows to skip the normal
    idle reset. */
function tryRestoreRunning() {
  const running = loadRunning();
  if (!running) return false;
  mode = running.mode;
  phase = running.phase;
  phase.laps = phase.laps || [];
  prefs = save({ activeTab: mode });
  setRingVisible(mode !== 'stopwatch' && mode !== 'random');
  if (mode === 'stopwatch') renderLaps();
  renderRestoredDisplay();
  disableOtherTabs(true);
  if (phase.status === 'running') {
    setButtonsRunning();
    startTicking();
    acquireWakeLock();
  } else {
    setButtonsPaused();
  }
  return true;
}

/** Re-adopts whatever the main window is doing. Strip mode only: the full
    view owns the timer, and a second window trying to drive it would fight
    over the same key. */
function followRunningState() {
  stopTicking();
  const running = loadRunning();
  if (!running) {
    phase = { status: 'idle' };
    paintStrip(0, null);
    return;
  }
  mode = running.mode;
  phase = running.phase;
  phase.laps = phase.laps || [];
  renderRestoredDisplay();
  if (phase.status === 'running') startTicking();
}

function initStripMode() {
  document.body.classList.add('strip-mode');
  document.getElementById('ambientStrip').hidden = false;
  followRunningState();
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === 'ct_running_v1') followRunningState();
  });
  // A window opened before the timer was started, or left open past the end,
  // otherwise sits on a stale reading until the next storage event. Cheap
  // enough to re-check on a slow interval.
  setInterval(followRunningState, 5000);
}

function init() {
  cacheEls();
  els.ringFg.style.strokeDasharray = String(RING_C);
  if (STRIP_MODE) { initStripMode(); return; }
  const restored = tryRestoreRunning();
  initTabs();
  initCountdownPanel();
  initPeriodOffer();
  initTransitionPanel();
  initRandomPanel();
  initStopwatchPanel();
  initRoundrobinPanel();
  initAgendaPanel();
  initSoundPanel();
  initDisplayPanel();
  initControls();
  if (!restored) resetPhaseForMode();
  board = initBoard({
    getPrefs: () => prefs,
    isSingleBusy: () => phase.status === 'running' || phase.status === 'paused',
    unlock: () => Sounds.unlock(),
    // One sound and one flash per tick, however many timers ended in it, by
    // the same Alert Sound card the single timer reads.
    onRing: () => { Sounds.play(prefs.sound.choice, effectiveVolume()); startZeroFlash(); },
    onRunning: (running) => { if (running) acquireWakeLock(); else releaseWakeLock(); }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
