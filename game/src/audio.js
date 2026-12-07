// SFX synth WebAudio — tanpa file audio. Crowd ambience = noise loop pelan.
export function createAudio() {
  let ctx = null, master = null, sfxBus = null, crowdGain = null, muted = false;
  try {
    const saved = JSON.parse(localStorage.getItem('derbi-senja-settings') || '{}');
    muted = !!saved.muted;
  } catch { /* abaikan */ }
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
      // Crowd: noise buffer loop lewat lowpass, gain mengikuti crowd meter.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
      crowdGain = ctx.createGain(); crowdGain.gain.value = 0.02;
      src.connect(filt); filt.connect(crowdGain); crowdGain.connect(master);
      src.start();
    } catch { return false; }
    return true;
  }
  function tone(freq0, freq1, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, freq, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t);
  }
  return {
    ensure,
    setCrowd(level) { if (crowdGain && !muted) crowdGain.gain.setTargetAtTime(0.015 + level * 0.05, ctx.currentTime, 0.4); },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem('derbi-senja-settings', JSON.stringify({ muted })); } catch { /* abaikan */ }
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
    click() { tone(660, 520, 0.07, 'square', 0.12); },
    kick(power = 1) { tone(150 + 60 * power, 55, 0.12, 'sine', 0.5); noise(0.06, 0.25, 900); },
    pass() { tone(320, 240, 0.07, 'sine', 0.25); },
    whistle(long = false) {
      const seq = long ? [0, 0.28, 0.56] : [0];
      for (const w of seq) { tone(2350, 2350, 0.22, 'square', 0.16, w); tone(2480, 2480, 0.22, 'square', 0.10, w); }
    },
    goal() {
      tone(523, 523, 0.14, 'square', 0.18); tone(659, 659, 0.14, 'square', 0.18, 0.14);
      tone(784, 784, 0.3, 'square', 0.2, 0.28);
      noise(1.4, 0.5, 700); noise(1.2, 0.35, 1400, 0.1);
    },
    save() { noise(0.25, 0.4, 500); tone(220, 110, 0.18, 'sine', 0.3); },
    foul() { tone(180, 90, 0.2, 'sawtooth', 0.25); },
    bounce() { tone(200, 120, 0.05, 'sine', 0.15); },
  };
}
