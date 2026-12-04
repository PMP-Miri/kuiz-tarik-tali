// Semua bunyi dijana terus dengan Web Audio API — tiada fail audio perlu dimuat naik.
const Sound = (() => {
  let ctx, master, musicBus, sfxBus, noiseBuf, schedTimer;
  let playing = false, nextTime = 0, step = 0, bar = 0, intensity = 0;
  const vol = { music: 0.5, sfx: 0.8 };
  const BPM = 140, S16 = 60 / BPM / 4;
  // Am – F – C – G : progresi epik yang mendebarkan
  const CHORDS = [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = vol.music; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function setVolume(kind, v) {
    vol[kind] = v;
    const bus = kind === 'music' ? musicBus : sfxBus;
    if (bus) bus.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  }

  function tone(freq, t, dur, o = {}) {
    const { type = 'sine', gain = 0.3, dest = sfxBus, attack = 0.005, slideTo, cutoff } = o;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (cutoff) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noise(t, dur, o = {}) {
    const { gain = 0.3, freq = 1000, q = 1, type = 'bandpass', dest = sfxBus, attack = 0.002 } = o;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  // ---------- Muzik latar: sequencer 16 langkah ----------
  function playStep(s, t) {
    const chord = CHORDS[bar % 4];
    const m = musicBus;
    // Kick four-on-the-floor
    if (s % 4 === 0) tone(150, t, 0.32, { slideTo: 42, gain: 0.95, dest: m });
    // Clap/snare pada 2 & 4
    if (s === 4 || s === 12) { noise(t, 0.18, { freq: 1700, q: 0.8, gain: 0.45, dest: m }); tone(190, t, 0.1, { type: 'triangle', gain: 0.2, dest: m }); }
    // Hi-hat
    if (s % 4 === 2) noise(t, 0.05, { type: 'highpass', freq: 8000, gain: 0.22, dest: m });
    else if (intensity > 0 && s % 2 === 1) noise(t, 0.03, { type: 'highpass', freq: 9000, gain: 0.09, dest: m });
    // Bass berdenyut (oktaf melompat)
    const root = chord[0] - 12;
    tone(hz(s % 4 === 2 ? root + 12 : root), t, S16 * 0.9, { type: 'sawtooth', gain: 0.16, dest: m, cutoff: 420 + intensity * 300 });
    // Arpeggio lead bila intensiti tinggi
    if (intensity > 0) {
      const n = chord[[0, 1, 2, 1][s % 4]] + 24 + (s >= 8 ? 12 : 0);
      tone(hz(n), t, S16 * 0.8, { type: 'square', gain: 0.045 * intensity, dest: m, cutoff: 2600 });
    }
    // Pad di awal bar
    if (s === 0) chord.forEach((n) => tone(hz(n + 12), t, S16 * 16, { type: 'sawtooth', gain: 0.035, attack: 0.3, dest: m, cutoff: 900 }));
    // Riser di hujung setiap 4 bar
    if (bar % 4 === 3 && s === 8) noise(t, S16 * 8, { type: 'bandpass', freq: 3000, q: 2, gain: 0.12, attack: S16 * 7.5, dest: m });
  }

  function scheduler() {
    while (nextTime < ctx.currentTime + 0.12) {
      playStep(step, nextTime);
      nextTime += S16;
      step = (step + 1) % 16;
      if (step === 0) bar++;
    }
  }

  function startMusic(level = 0) {
    init(); if (!ctx) return;
    intensity = level;
    if (playing) return;
    playing = true; step = 0; bar = 0; nextTime = ctx.currentTime + 0.05;
    schedTimer = setInterval(scheduler, 25);
  }
  function stopMusic() { playing = false; clearInterval(schedTimer); }
  function setIntensity(l) { intensity = l; }

  // ---------- Kesan bunyi ----------
  const sfx = {
    click() { const t = ctx.currentTime; tone(880, t, 0.06, { type: 'triangle', gain: 0.2 }); },
    join() { const t = ctx.currentTime; [72, 79, 84].forEach((n, i) => tone(hz(n), t + i * 0.06, 0.18, { type: 'triangle', gain: 0.25 })); },
    tick(urgent) { const t = ctx.currentTime; tone(urgent ? 1320 : 990, t, 0.05, { type: 'square', gain: urgent ? 0.12 : 0.06, cutoff: 4000 }); },
    count() { const t = ctx.currentTime; tone(hz(69), t, 0.35, { type: 'square', gain: 0.18, cutoff: 3000 }); },
    go() { const t = ctx.currentTime; tone(hz(81), t, 0.7, { type: 'sawtooth', gain: 0.22, cutoff: 4000 }); tone(hz(76), t, 0.7, { type: 'sawtooth', gain: 0.15, cutoff: 4000 }); noise(t, 0.6, { freq: 2500, gain: 0.2 }); },
    correct() { const t = ctx.currentTime; [76, 80, 83, 88].forEach((n, i) => tone(hz(n), t + i * 0.07, 0.25, { type: 'triangle', gain: 0.25 })); },
    wrong() { const t = ctx.currentTime; tone(160, t, 0.45, { type: 'sawtooth', gain: 0.22, slideTo: 90, cutoff: 900 }); tone(166, t, 0.45, { type: 'square', gain: 0.1, slideTo: 85, cutoff: 700 }); },
    pull() { const t = ctx.currentTime; noise(t, 0.35, { type: 'lowpass', freq: 600, gain: 0.35, attack: 0.03 }); tone(90, t, 0.25, { slideTo: 55, gain: 0.5 }); },
    reveal() { const t = ctx.currentTime; noise(t, 0.4, { freq: 4000, q: 3, gain: 0.15, attack: 0.3 }); tone(hz(84), t + 0.3, 0.4, { type: 'triangle', gain: 0.2 }); },
    cheer() {
      const t = ctx.currentTime;
      // Fanfare
      [[60, 64, 67], [62, 65, 69], [64, 67, 72]].forEach((ch, i) =>
        ch.forEach((n) => tone(hz(n + 12), t + i * 0.22, i === 2 ? 1.6 : 0.2, { type: 'sawtooth', gain: 0.12, cutoff: 3200, attack: 0.02 })));
      // Sorakan orang ramai (noise berlapis)
      for (let i = 0; i < 26; i++) noise(t + Math.random() * 3.5, 0.8 + Math.random() * 1.6, { freq: 500 + Math.random() * 1800, q: 1.4, gain: 0.07 + Math.random() * 0.06, attack: 0.25 });
      // Tepukan
      for (let i = 0; i < 90; i++) noise(t + 0.3 + Math.random() * 4.5, 0.05, { freq: 1500 + Math.random() * 1500, q: 1.2, gain: 0.12 + Math.random() * 0.12 });
      // "Wooo!"
      for (let i = 0; i < 5; i++) { const s = t + 0.2 + Math.random(); const f = 300 + Math.random() * 250; tone(f, s, 1.1, { type: 'triangle', gain: 0.05, slideTo: f * 1.7, attack: 0.15 }); }
    },
  };

  function play(name, arg) { init(); if (!ctx || !sfx[name]) return; sfx[name](arg); }

  return { init, play, startMusic, stopMusic, setIntensity, setVolume };
})();
