// ct-sounds.js — eight alert tones synthesized with the Web Audio API (chime,
// bell and buzzer since the start; gong, marimba, ding, harp and alarm since G14,
// each under 1.5 s and made of oscillators only).
// No audio files to fetch, so nothing here can fail on a filtered school network
// or a blocked CDN. `unlock()` must run inside a user-gesture handler (a Start or
// Test-sound click) because browsers refuse to start an AudioContext otherwise.

export const SOUND_NAMES = ['chime', 'bell', 'buzzer', 'gong', 'marimba', 'ding', 'harp', 'alarm'];

let ctx = null;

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

/** Plays `name` at `volume` (0-1). No-ops for 'none', zero volume, or before unlock(). */
export function play(name, volume) {
  if (!ctx || !SOUND_NAMES.includes(name) || volume <= 0) return;
  const master = ctx.createGain();
  master.gain.value = Math.min(1, Math.max(0, volume));
  master.connect(ctx.destination);
  render(name, master, ctx.currentTime + 0.01);
}

export default { SOUND_NAMES, unlock, play };
