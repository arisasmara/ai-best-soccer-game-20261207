// audio.js — the match's sounds, synthesized with WebAudio: no audio files.
// The context is created on the first user gesture; before that every call
// is a silent no-op, so a headless screenshot run stays quiet.

/** Returns the sound board: kick(), whistle(), cheer(), click(), setMuted(). */
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const len = ctx.sampleRate * 0.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, when = 0) {
    if (!ctx || muted || !noiseBuf) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    /** Call on the first key or click so later sounds have a context. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** A boot on the ball: low thump. */
    kick() {
      if (!ensure()) return;
      tone(140, 0.09, 'sine', 0.5);
      noise(0.06, 0.25, 900);
    },
    /** One peep for kickoff, three for full time. */
    whistle(long) {
      if (!ensure()) return;
      tone(2350, 0.16, 'square', 0.12);
      tone(2350, 0.16, 'square', 0.12, 0.22);
      if (long) tone(2350, 0.5, 'square', 0.12, 0.44);
    },
    /** A goal: the crowd swells and a little rising cheer. */
    cheer() {
      if (!ensure()) return;
      noise(1.4, 0.4, 1200);
      tone(523, 0.12, 'triangle', 0.2, 0.05);
      tone(659, 0.12, 'triangle', 0.2, 0.17);
      tone(784, 0.3, 'triangle', 0.22, 0.29);
    },
    /** A soft tick for menu clicks. */
    click() {
      if (!ensure()) return;
      tone(660, 0.05, 'triangle', 0.15);
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
  };
}
