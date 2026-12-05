/* we-audio.js — the optional tone of 114 Wave Explorer (improvement list S05, AI-162).
   `window.WaveAudio`. Page-local on purpose: the site has no shared audio, and the rule copied
   from 087 and 067 is only this one: THE AudioContext IS MADE ON A USER GESTURE, the first
   press of the tone toggle, never on load and never on entering fullscreen.

       var tone = WaveAudio.create();
       tone.supported            false when the browser has no AudioContext
       tone.prepare()            makes the context, silent (call it from the press)
       tone.start(hz, gain)      makes the context if prepare() has not, then fades the
                                 sine in
       tone.set(hz, gain)        glides to a new pitch and loudness (no clicks)
       tone.stop()               fades it out; the context is kept for the next start
       tone.playing; tone.contexts (how many were made: never more than one)

   One OscillatorNode (sine) and one GainNode, made with the context and kept. Every change is
   a setTargetAtTime with a 0.05 s time constant, so a slider dragged fast never clicks. */
(function (global) {
  'use strict';

  var TC = 0.05;

  function create() {
    var Ctor = global.AudioContext || global.webkitAudioContext;
    var ctx = null, osc = null, amp = null;
    function make(hz) {
      ctx = new Ctor();
      api.contexts++;
      osc = ctx.createOscillator();
      amp = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz;
      amp.gain.value = 0;
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
    }
    var api = {
      supported: typeof Ctor === 'function',
      playing: false,
      contexts: 0,
      prepare: function () {
        if (api.supported && !ctx) make(440);
        return !!ctx;
      },
      start: function (hz, gain) {
        if (!api.supported) return false;
        if (!ctx) make(hz);
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
        api.playing = true;
        api.set(hz, gain);
        return true;
      },
      set: function (hz, gain) {
        if (!ctx || !api.playing) return;
        var now = ctx.currentTime;
        osc.frequency.setTargetAtTime(hz, now, TC);
        amp.gain.setTargetAtTime(gain, now, TC);
      },
      stop: function () {
        if (!ctx || !api.playing) return;
        api.playing = false;
        amp.gain.setTargetAtTime(0, ctx.currentTime, TC);
      }
    };
    return api;
  }

  global.WaveAudio = { create: create, TIME_CONSTANT: TC };
})(typeof window !== 'undefined' ? window : this);
