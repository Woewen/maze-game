// Synthesised WebAudio: no audio files, everything is oscillators and
// filtered noise — a dusk pad underfoot, chimes for fireflies, a low
// thud when a shadow wisp brushes the lantern.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let padNodes = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, seconds, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!ensureContext()) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noiseBurst(seconds, { gain = 0.15, lowpass = 800, delay = 0 } = {}) {
    if (!ensureContext()) return;
    const start = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
  }

  return {
    unlock() {
      ensureContext();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    // A soft two-note dusk pad that runs while a run is live.
    startPad() {
      if (!ensureContext() || padNodes) return;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 2.5);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      const oscs = [110, 164.81, 220].map((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 2 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = i * 4 - 4;
        osc.connect(filter);
        osc.start();
        return osc;
      });
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();
      filter.connect(gain).connect(master);
      padNodes = { gain, oscs, lfo };
    },
    stopPad() {
      if (!padNodes || !ctx) return;
      const { gain, oscs, lfo } = padNodes;
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      const stopAt = ctx.currentTime + 0.7;
      for (const osc of oscs) osc.stop(stopAt);
      lfo.stop(stopAt);
      padNodes = null;
    },
    step() {
      noiseBurst(0.05, { gain: 0.035, lowpass: 500 });
    },
    firefly() {
      tone(1318.5, 0.35, { gain: 0.12 });
      tone(1975.5, 0.45, { gain: 0.07, delay: 0.07 });
    },
    star() {
      tone(1046.5, 0.3, { type: 'triangle', gain: 0.14 });
      tone(1568, 0.4, { type: 'triangle', gain: 0.12, delay: 0.09 });
      tone(2093, 0.55, { type: 'triangle', gain: 0.1, delay: 0.18 });
    },
    key() {
      tone(880, 0.16, { type: 'square', gain: 0.05 });
      tone(1174.7, 0.28, { type: 'square', gain: 0.05, delay: 0.1 });
    },
    lockedGate() {
      tone(196, 0.22, { type: 'square', gain: 0.06 });
      tone(185, 0.3, { type: 'square', gain: 0.06, delay: 0.14 });
    },
    wispHit() {
      tone(320, 0.4, { type: 'sawtooth', gain: 0.1, slideTo: 90 });
      noiseBurst(0.3, { gain: 0.12, lowpass: 900 });
    },
    click() {
      tone(660, 0.08, { type: 'triangle', gain: 0.08 });
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) =>
        tone(freq, 0.7, { type: 'triangle', gain: 0.14, delay: i * 0.13 }));
    },
    lose() {
      [392, 329.63, 261.63, 196].forEach((freq, i) =>
        tone(freq, 0.8, { type: 'triangle', gain: 0.12, delay: i * 0.2 }));
    },
  };
}
