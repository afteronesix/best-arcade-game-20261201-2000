// NEON DRIFT: STARFALL SALVAGE — WebAudio synth SFX + a small music loop.
// No audio files: every sound is oscillators and filtered noise, created on
// the first user gesture so browsers allow the context to start.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(60, t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  const sfx = {
    shoot() { tone(880, 0.09, 'square', 0.08, 240); },
    explode() { noise(0.32, 0.32, 1400); tone(150, 0.28, 'sawtooth', 0.14, 40); },
    pickup() { tone(1046, 0.08, 'sine', 0.16); tone(1568, 0.12, 'sine', 0.14, null, 0.05); },
    powerup() {
      tone(523, 0.1, 'triangle', 0.18);
      tone(659, 0.1, 'triangle', 0.18, null, 0.07);
      tone(784, 0.16, 'triangle', 0.2, null, 0.14);
    },
    hit() { noise(0.4, 0.4, 900); tone(220, 0.35, 'sawtooth', 0.2, 50); },
    wave() { tone(392, 0.14, 'triangle', 0.2); tone(587, 0.2, 'triangle', 0.2, null, 0.1); },
    bomb() { noise(0.7, 0.5, 2400); tone(90, 0.6, 'sine', 0.3, 30); },
    dash() { noise(0.16, 0.12, 3000); },
    over() {
      tone(440, 0.22, 'triangle', 0.2);
      tone(349, 0.22, 'triangle', 0.2, null, 0.2);
      tone(262, 0.45, 'triangle', 0.22, null, 0.4);
    },
  };

  // 16-step loop: driving bass + sparse neon arpeggio, quiet under the SFX.
  const bassLine = [55, 55, 82.4, 55, 65.4, 55, 98, 82.4];
  const arpLine = [440, 0, 523, 659, 0, 587, 440, 0, 349, 0, 440, 523, 659, 0, 784, 659];
  function musicStep() {
    if (!ctx || muted) return;
    const bar = Math.floor(step / 8) % bassLine.length;
    if (step % 2 === 0) tone(bassLine[bar], 0.16, 'sawtooth', 0.07);
    const note = arpLine[step % arpLine.length];
    if (note) tone(note, 0.11, 'square', 0.035);
    step += 1;
  }

  return {
    unlock() {
      if (ensure() && !musicTimer) {
        musicTimer = window.setInterval(musicStep, 145);
      }
    },
    play(name) {
      if (sfx[name]) sfx[name]();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
  };
}
