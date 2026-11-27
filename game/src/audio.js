// All sound is synthesised with WebAudio: no audio files, nothing over the network.
// Every method is safe to call before the context exists (it just does nothing),
// and the context is only created from a user gesture, so a screenshot run stays silent.
export function createSoundBank() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let nextNoteAt = 0;
  let noteIndex = 0;

  // A cheerful little banjo-ish loop in C major pentatonic, one pluck per beat.
  const MELODY = [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 784, 659, 523, 0, 392];
  const BEAT = 0.21;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      nextNoteAt = context.currentTime + 0.1;
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, seconds, type, volume, when = 0, slideTo = 0) {
    if (context === null || master === null) return;
    try {
      const start = context.currentTime + when;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo > 0) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(seconds, volume, lowpass) {
    if (context === null || master === null) return;
    try {
      const length = Math.max(1, Math.floor(context.sampleRate * seconds));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start();
    } catch {
      // Sound is garnish.
    }
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
    jump() {
      tone(280, 0.16, 'sine', 0.22, 0, 620);
    },
    dash() {
      noise(0.18, 0.16, 2400);
      tone(520, 0.12, 'triangle', 0.14, 0, 900);
    },
    gobble() {
      // Two quick gobbles: a low cluck that wobbles down, twice.
      tone(190, 0.09, 'square', 0.16, 0, 120);
      tone(170, 0.09, 'square', 0.16, 0.11, 110);
      tone(200, 0.12, 'square', 0.16, 0.24, 120);
    },
    pickup() {
      tone(880, 0.09, 'triangle', 0.2);
      tone(1318, 0.12, 'triangle', 0.18, 0.07);
    },
    feather() {
      tone(659, 0.1, 'triangle', 0.2);
      tone(880, 0.1, 'triangle', 0.2, 0.08);
      tone(1174, 0.16, 'triangle', 0.2, 0.16);
    },
    hit() {
      noise(0.22, 0.3, 900);
      tone(140, 0.25, 'sawtooth', 0.22, 0, 60);
    },
    stage() {
      tone(523, 0.12, 'triangle', 0.2);
      tone(784, 0.18, 'triangle', 0.2, 0.1);
    },
    caught() {
      // A sad little descending trombone: wah, wah, wah-wah.
      tone(311, 0.3, 'sawtooth', 0.2, 0, 294);
      tone(294, 0.3, 'sawtooth', 0.2, 0.32, 277);
      tone(277, 0.55, 'sawtooth', 0.22, 0.64, 220);
    },
    escaped() {
      const notes = [523, 659, 784, 1046, 784, 1046];
      notes.forEach((frequency, index) => tone(frequency, 0.22, 'triangle', 0.22, index * 0.13));
    },
    click() {
      tone(660, 0.06, 'triangle', 0.16);
    },
    /** Called every frame while playing: schedules the background pluck loop. */
    music(dt) {
      if (context === null || muted) return;
      musicTimer += dt;
      if (musicTimer < 0.05) return;
      musicTimer = 0;
      try {
        while (nextNoteAt < context.currentTime + 0.25) {
          const frequency = MELODY[noteIndex % MELODY.length];
          if (frequency > 0) {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.type = 'triangle';
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0.0001, nextNoteAt);
            gain.gain.exponentialRampToValueAtTime(0.07, nextNoteAt + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, nextNoteAt + BEAT * 0.9);
            oscillator.connect(gain);
            gain.connect(master);
            oscillator.start(nextNoteAt);
            oscillator.stop(nextNoteAt + BEAT);
          }
          noteIndex += 1;
          nextNoteAt += BEAT;
        }
      } catch {
        // Sound is garnish.
      }
    },
  };
}
