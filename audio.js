/* audio.js — tiny synthesis engine built only on the native Web Audio API.
   No samples or audio files: every sound is generated from oscillators,
   filtered noise and gain envelopes. */
const AudioEngine = (() => {
  let ctx = null, master = null, analyser = null, noiseBuf = null;
  let volume = 0.8, muted = false;

  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const midiName = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function applyGain() {
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
  }

  // Browsers only allow audio after a user gesture, so the context is created lazily.
  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      master.connect(comp);
      comp.connect(analyser);
      analyser.connect(ctx.destination);

      // One second of white noise, reused by snare and hi-hat.
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      applyGain();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // Two slightly detuned oscillators -> low-pass filter -> envelope -> master.
  function makeVoice(midi, type, when, gain, attack) {
    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(12000, midiToFreq(midi) * 8 + 800);
    filter.Q.value = 0.7;
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(gain, when + Math.max(attack, 0.005));
    const oscs = [-6, 6].map((detune) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = midiToFreq(midi);
      o.detune.value = detune;
      o.connect(filter);
      o.start(when);
      return o;
    });
    filter.connect(env);
    env.connect(master);
    return { env, oscs };
  }

  // Start a held note (for keyboards). Returns a handle with stop().
  function startNote(midi, o = {}) {
    if (!init()) return null;
    const { type = 'sawtooth', attack = 0.02, release = 0.4, gain = 0.25 } = o;
    const v = makeVoice(midi, type, ctx.currentTime, gain, attack);
    return {
      stop() {
        const n = ctx.currentTime;
        v.env.gain.cancelScheduledValues(n);
        v.env.gain.setValueAtTime(Math.max(v.env.gain.value, 0.0001), n);
        v.env.gain.exponentialRampToValueAtTime(0.0001, n + release);
        v.oscs.forEach((x) => x.stop(n + release + 0.05));
      },
    };
  }

  // Schedule a note with a fixed length at an exact audio-clock time.
  function playNoteAt(midi, when, dur, o = {}) {
    if (!init()) return;
    const { type = 'sawtooth', attack = 0.01, release = 0.25, gain = 0.25 } = o;
    const v = makeVoice(midi, type, when, gain, attack);
    v.env.gain.setValueAtTime(gain, when + Math.max(dur, attack + 0.01));
    v.env.gain.exponentialRampToValueAtTime(0.0001, when + dur + release);
    v.oscs.forEach((x) => x.stop(when + dur + release + 0.05));
  }

  function noise(when, dur, filterType, freq, level, decay) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + decay);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(when);
    src.stop(when + dur);
  }

  // Kick: a sine whose pitch drops fast (150Hz -> 40Hz) with a decaying level.
  function kick(when) {
    if (!init()) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, when);
    o.frequency.exponentialRampToValueAtTime(40, when + 0.12);
    g.gain.setValueAtTime(1, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.4);
    o.connect(g); g.connect(master);
    o.start(when);
    o.stop(when + 0.45);
  }

  // Snare: filtered noise burst + short triangle "body".
  function snare(when) {
    if (!init()) return;
    noise(when, 0.25, 'highpass', 1500, 0.55, 0.2);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, when);
    o.frequency.exponentialRampToValueAtTime(120, when + 0.1);
    g.gain.setValueAtTime(0.45, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.12);
    o.connect(g); g.connect(master);
    o.start(when);
    o.stop(when + 0.15);
  }

  // Hi-hat: very bright noise; open hats just ring longer.
  function hat(when, open = false) {
    if (!init()) return;
    const decay = open ? 0.3 : 0.05;
    noise(when, decay + 0.05, 'highpass', 7000, 0.3, decay);
  }

  return {
    init,
    now: () => (ctx ? ctx.currentTime : 0),
    startNote, playNoteAt, kick, snare, hat,
    midiName, midiToFreq,
    getAnalyser: () => analyser,
    setVolume(v) { volume = v; applyGain(); },
    setMuted(m) { muted = m; applyGain(); },
    isMuted: () => muted,
  };
})();
