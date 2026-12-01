// All sound, synthesized with WebAudio: no audio files, nothing fetched.
// A chop thunk, pickup plucks, a wolf growl, fire crackle, a dawn chime and a
// slow plucked melody that turns low and sparse when night falls. Created lazily
// on the first user gesture (browsers block audio before one) and muted with M.
const MELODY_DAY = [523, 659, 784, 659, 587, 698, 880, 698, 784, 659, 587, 523, 587, 659, 587, 0];
const MELODY_NIGHT = [392, 0, 330, 0, 294, 0, 262, 0, 330, 0, 294, 0, 262, 0, 196, 0];
const BASS = [131, 165, 196, 165];

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;
  let night = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.42;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const len = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = context.createBufferSource();
    src.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  function startMusic() {
    if (musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (muted || !context) return;
      const melody = night ? MELODY_NIGHT : MELODY_DAY;
      const freq = melody[step % melody.length];
      if (freq > 0) {
        const t = context.currentTime;
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.5, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(t);
        osc.stop(t + 0.95);
      }
      if (step % 4 === 0) tone(BASS[(step / 4) % BASS.length | 0], 1.4, 'sine', 0.10);
      step += 1;
    }, 460);
  }

  return {
    unlock() { if (ensure()) { if (context.state === 'suspended') context.resume(); startMusic(); } },
    toggleMute() { muted = !muted; return muted; },
    setNight(value) { night = value; },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'square', 0.18, 70); },
    pickup() { tone(660, 0.1, 'sine', 0.25); window.setTimeout(() => tone(880, 0.14, 'sine', 0.22), 70); },
    build() { noise(0.16, 0.4, 500); tone(90, 0.2, 'sine', 0.3, 55); },
    swing() { noise(0.08, 0.22, 2400); },
    hit() { tone(220, 0.16, 'sawtooth', 0.22, 90); noise(0.1, 0.3, 700); },
    hurt() { tone(180, 0.3, 'sawtooth', 0.3, 60); },
    eat() { tone(300, 0.07, 'square', 0.16); window.setTimeout(() => tone(240, 0.07, 'square', 0.16), 90); },
    cook() { noise(0.4, 0.25, 1200); tone(520, 0.3, 'sine', 0.18, 780); },
    growl() { tone(75, 0.9, 'sawtooth', 0.28, 48); tone(55, 0.9, 'sawtooth', 0.2, 38); },
    dawn() { [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => tone(f, 0.5, 'triangle', 0.25), i * 130)); },
    dusk() { [392, 330, 262, 196].forEach((f, i) => window.setTimeout(() => tone(f, 0.6, 'triangle', 0.22), i * 160)); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => window.setTimeout(() => tone(f, 0.7, 'triangle', 0.25), i * 150)); },
    lose() { [330, 294, 262, 196].forEach((f, i) => window.setTimeout(() => tone(f, 0.8, 'sine', 0.25), i * 200)); },
  };
}
