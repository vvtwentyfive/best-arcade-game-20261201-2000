// Sound made by code: short WebAudio bleeps, no audio files. The context is created lazily on
// the first user gesture (browsers refuse sound before one); until then every call is a no-op.
// M toggles mute. Nothing here allocates per frame: one oscillator + gain per bleep.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    /** Call from any key/click handler so the browser lets the context start. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Rescue chirp: higher and brighter the riskier the fish was. */
    rescue(multiplier) {
      tone(520 + multiplier * 110, 0.14, 'sine', 0.16, 780 + multiplier * 140);
    },
    /** Hull hit: a low thud with a downward slide. */
    hit() {
      tone(180, 0.3, 'sawtooth', 0.2, 55);
    },
    /** Wave cleared: two rising notes. */
    wave() {
      tone(440, 0.12, 'triangle', 0.16);
      tone(660, 0.18, 'triangle', 0.16);
    },
    /** Game over: a slow fall. */
    over() {
      tone(392, 0.7, 'triangle', 0.18, 98);
    },
    /** Menu confirm blip. */
    confirm() {
      tone(660, 0.08, 'square', 0.08, 880);
    },
  };
}
