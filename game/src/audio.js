// Sound, synthesized live with WebAudio — no audio files, nothing to load.
// Every effect is one or two oscillator notes with a fast envelope, so the
// table sounds like a table: a thunk for the flippers, a boing for the
// planets, a chime for the ramps. The context starts on the first gesture;
// before that, play() is a silent no-op.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function note(freq, at, dur, type, vol, slideTo) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, context.currentTime + at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + at + dur);
    gain.gain.setValueAtTime(0, context.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, context.currentTime + at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + at + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(context.currentTime + at);
    osc.stop(context.currentTime + at + dur + 0.02);
  }

  const SOUNDS = {
    flip() {
      note(170, 0, 0.06, 'square', 0.5, 120);
    },
    bumper() {
      note(320, 0, 0.14, 'sine', 0.7, 170);
      note(640, 0, 0.08, 'triangle', 0.3);
    },
    sling() {
      note(240, 0, 0.09, 'triangle', 0.5, 180);
    },
    lane() {
      note(880, 0, 0.09, 'sine', 0.5);
    },
    target() {
      note(520, 0, 0.07, 'square', 0.4);
    },
    ramp() {
      note(660, 0, 0.1, 'sine', 0.5);
      note(990, 0.08, 0.14, 'sine', 0.5);
    },
    rampExit() {
      note(440, 0, 0.08, 'sine', 0.25);
    },
    launch() {
      note(200, 0, 0.25, 'sawtooth', 0.3, 900);
    },
    skill() {
      note(660, 0, 0.1, 'sine', 0.5);
      note(880, 0.09, 0.1, 'sine', 0.5);
      note(1320, 0.18, 0.2, 'sine', 0.5);
    },
    jackpot() {
      [523, 659, 784, 1046].forEach((f, i) => note(f, i * 0.07, 0.16, 'triangle', 0.5));
    },
    drain() {
      note(150, 0, 0.4, 'sawtooth', 0.4, 55);
    },
    save() {
      note(392, 0, 0.12, 'sine', 0.5);
      note(523, 0.1, 0.2, 'sine', 0.5);
    },
    multiball() {
      [440, 554, 659, 880, 1108].forEach((f, i) => note(f, i * 0.06, 0.12, 'square', 0.35));
    },
    bonus() {
      note(784, 0, 0.08, 'sine', 0.4);
      note(988, 0.08, 0.12, 'sine', 0.4);
    },
    tilt() {
      note(95, 0, 0.35, 'sawtooth', 0.5, 70);
    },
    nudge() {
      note(120, 0, 0.06, 'square', 0.3);
    },
    combo(level) {
      const base = 500 + Math.min(level, 6) * 90;
      note(base, 0, 0.09, 'sine', 0.5);
      note(base * 1.5, 0.07, 0.12, 'sine', 0.5);
    },
    over() {
      [392, 330, 262, 196].forEach((f, i) => note(f, i * 0.14, 0.22, 'triangle', 0.45));
    },
  };

  return {
    /** Play a named effect; silent until the first user gesture. */
    play(name, arg) {
      if (muted || !ensure()) return;
      const fn = SOUNDS[name];
      if (fn) {
        try {
          fn(arg);
        } catch {
          // Audio is decoration: a failure here never breaks the game.
        }
      }
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.22;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
