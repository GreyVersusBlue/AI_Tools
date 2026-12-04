// ct-sounds.js — eight alert tones synthesized with the Web Audio API (chime,
// bell and buzzer since the start; gong, marimba, ding, harp and alarm since G14,
// each under 1.5 s and made of oscillators only).
// No audio files to fetch, so nothing here can fail on a filtered school network
// or a blocked CDN. The one exception is 'file' (G14): a short audio file the
// teacher chose, kept in this browser's IndexedDB by ct-app.js and handed here
// by a loader; if it cannot be read or decoded, the chime plays instead and the
// page is told why. `unlock()` must run inside a user-gesture handler (a Start or
// Test-sound click) because browsers refuse to start an AudioContext otherwise.

export const SOUND_NAMES = ['chime', 'bell', 'buzzer', 'gong', 'marimba', 'ding', 'harp', 'alarm'];

// The teacher's own file: limits checked when it is chosen.
export const FILE_MAX_BYTES = 1024 * 1024;
export const FILE_MAX_SECONDS = 20;

let ctx = null;
let fileLoader = null;     // () => Promise<Blob|null>, set by the page
let fileBuffer = null;     // the decoded file, once it has played
let fileFailed = null;     // (message) => void, set by the page

export function unlock() {
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(dest, freq, startTime, duration, type, peakGain) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

function render(name, dest, now) {
  if (name === 'chime') {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(dest, f, now + i * 0.13, 0.5, 'sine', 0.4));
  } else if (name === 'bell') {
    tone(dest, 392, now, 1.6, 'sine', 0.5);
    tone(dest, 392 * 2.41, now, 1.1, 'sine', 0.18);
  } else if (name === 'buzzer') {
    tone(dest, 220, now, 0.18, 'square', 0.3);
    tone(dest, 220, now + 0.25, 0.18, 'square', 0.3);
    tone(dest, 220, now + 0.5, 0.32, 'square', 0.3);
  } else if (name === 'gong') {
    // A low fundamental with inharmonic partials, the higher ones dying first.
    tone(dest, 98, now, 1.4, 'sine', 0.5);
    tone(dest, 98 * 1.47, now, 1.1, 'sine', 0.22);
    tone(dest, 98 * 2.09, now, 0.8, 'sine', 0.14);
    tone(dest, 98 * 2.76, now, 0.5, 'triangle', 0.08);
  } else if (name === 'marimba') {
    // Four short wooden notes (G4 C5 E5 G5): a fundamental and a faint fourth partial.
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      tone(dest, f, now + i * 0.12, 0.32, 'sine', 0.45);
      tone(dest, f * 4, now + i * 0.12, 0.08, 'sine', 0.06);
    });
  } else if (name === 'ding') {
    // One high, clear strike (E6) with its octave.
    tone(dest, 1318.51, now, 0.9, 'sine', 0.35);
    tone(dest, 2637.02, now, 0.4, 'sine', 0.08);
  } else if (name === 'harp') {
    // An upward C-major arpeggio, each string ringing under the next.
    [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => tone(dest, f, now + i * 0.08, 0.7, 'triangle', 0.3));
  } else if (name === 'alarm') {
    // Two pitches traded quickly, four times.
    for (let i = 0; i < 8; i++) tone(dest, i % 2 ? 660 : 880, now + i * 0.13, 0.11, 'square', 0.18);
  }
}

/** Where 'file' reads its blob from, and who hears when it cannot be played.
    A new loader forgets the decoded copy of the old file. */
export function setFile(loader, onFail) {
  fileLoader = loader;
  fileFailed = onFail || null;
  fileBuffer = null;
}

/** Decodes a blob to an AudioBuffer (rejects if the browser cannot read it).
    Needs unlock() first; a context that has not started still decodes. */
export async function decode(blob) {
  if (!ctx) throw new Error('no audio');
  const bytes = await blob.arrayBuffer();
  return ctx.decodeAudioData(bytes);
}

function playBuffer(buffer, dest, now) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(dest);
  src.start(now);
  src.stop(now + Math.min(buffer.duration, FILE_MAX_SECONDS));
}

async function playFile(dest, now) {
  try {
    if (!fileBuffer) {
      const blob = fileLoader ? await fileLoader() : null;
      if (!blob) throw new Error('missing');
      fileBuffer = await decode(blob);
    }
    playBuffer(fileBuffer, dest, Math.max(now, ctx.currentTime + 0.01));
  } catch (e) {
    render('chime', dest, ctx.currentTime + 0.01);
    if (fileFailed) fileFailed(e && e.message === 'missing'
      ? 'Your sound file is no longer in this browser, so the chime played instead.'
      : 'Your sound file could not be played, so the chime played instead.');
  }
}

/** Plays `name` at `volume` (0-1). No-ops for 'none', zero volume, or before unlock(). */
export function play(name, volume) {
  if (!ctx || !(SOUND_NAMES.includes(name) || name === 'file') || volume <= 0) return;
  const master = ctx.createGain();
  master.gain.value = Math.min(1, Math.max(0, volume));
  master.connect(ctx.destination);
  if (name === 'file') playFile(master, ctx.currentTime + 0.01);
  else render(name, master, ctx.currentTime + 0.01);
}

export default { SOUND_NAMES, FILE_MAX_BYTES, FILE_MAX_SECONDS, unlock, play, setFile, decode };
