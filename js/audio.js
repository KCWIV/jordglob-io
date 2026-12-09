/**
 * jordglob.io — Zero-KB Web Audio API Synthesizer
 * 100% original Minecraft-inspired blocky SFX & gentle ambient felt-piano loop.
 * Zero external audio downloads, instant response, legally spotless.
 */

export class JordglobAudio {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = false;
    this.musicTimer = null;
    this.musicMaster = null;
    this.musicChain = [];
    this.stopCleanupTimer = null;
    this.chordStep = 0;

    // Warm C418-inspired dreamy ambient chords (Fmaj7 -> Dm9 -> Bbmaj7 -> C6)
    this.chords = [
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [146.83, 220.00, 261.63, 329.63], // Dm9
      [233.08, 293.66, 349.23, 440.00], // Bbmaj7
      [196.00, 261.63, 329.63, 440.00]  // C6/G
    ];
    this.melodyPool = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Short filtered noise burst for woody/grassy/snowy/stone block crunch
  playNoiseBurst(duration, filterType, freq, q, volume) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, ctx.currentTime);
    filter.Q.setValueAtTime(q, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  // Crisp blocky UI button click
  playUiClick() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  // Biome-matched globe tap & spark collect SFX
  playGlobeTap(biome) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (biome === 'nether') {
      // Deep basalt crunch + warm ember shimmer
      this.playNoiseBurst(0.11, 'lowpass', 520, 1.4, 0.2);

      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(135, now);
      thud.frequency.exponentialRampToValueAtTime(58, now + 0.1);
      thudGain.gain.setValueAtTime(0.16, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.12);

      // Warm ember chime
      const emberNotes = [392.0, 440.0, 523.25, 587.33];
      const f = emberNotes[Math.floor(Math.random() * emberNotes.length)];
      this.playSparkBell(f, now + 0.03, 0.24, 0.075, 'triangle');
      return;
    }

    if (biome === 'snow') {
      // Soft snowy crunch + crystalline ice bell
      this.playNoiseBurst(0.09, 'bandpass', 2400, 1.8, 0.12);
      const iceNotes = [1046.5, 1174.66, 1318.51, 1567.98];
      const f = iceNotes[Math.floor(Math.random() * iceNotes.length)];
      this.playSparkBell(f, now + 0.02, 0.34, 0.075, 'sine');
      this.playSparkBell(f * 1.5, now + 0.05, 0.22, 0.035, 'sine');
      return;
    }

    // Overworld: tactile grassy block pop + bright XP-orb chime!
    this.playNoiseBurst(0.08, 'bandpass', 1100, 1.2, 0.14);

    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(240, now);
    pop.frequency.exponentialRampToValueAtTime(420, now + 0.055);
    popGain.gain.setValueAtTime(0.1, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    pop.connect(popGain);
    popGain.connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.07);

    // Sparkling XP orb ding (randomized high pentatonic chime)
    const xpPitches = [783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51];
    const pitch = xpPitches[Math.floor(Math.random() * xpPitches.length)];
    this.playSparkBell(pitch, now + 0.035, 0.26, 0.085, 'sine');
  }

  playSparkBell(freq, startTime, duration, volume, type = 'sine') {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    // Gentle upward shimmer like a classic XP pickup
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, startTime + duration * 0.4);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  // Celebratory XP Level-Up arpeggio every 10 sparks!
  playLevelUp() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, i) => {
      this.playSparkBell(freq, now + i * 0.085, 0.42, 0.095, 'triangle');
      this.playSparkBell(freq * 2, now + i * 0.085, 0.3, 0.03, 'sine');
    });
  }

  // Biome switch whoosh + chord
  playBiomeSwitch(biome) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const map = {
      overworld: [392.0, 493.88, 587.33],
      nether: [196.0, 233.08, 293.66],
      snow: [523.25, 659.25, 783.99]
    };
    (map[biome] || map.overworld).forEach((f, idx) => {
      this.playSparkBell(f, now + idx * 0.05, 0.3, 0.06, 'triangle');
    });
  }

  // =========================================================================
  // ORIGINAL DREAMY AMBIENT FELT-PIANO LOOP (C418-INSPIRED, 0 KB)
  // =========================================================================
  toggleMusic() {
    if (this.musicEnabled) {
      this.stopMusic();
      return false;
    } else {
      this.startMusic();
      return true;
    }
  }

  startMusic() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.stopCleanupTimer) {
      clearTimeout(this.stopCleanupTimer);
      this.stopCleanupTimer = null;
    }
    this.musicEnabled = true;

    if (!this.musicMaster) {
      this.musicMaster = ctx.createGain();
      this.musicMaster.gain.setValueAtTime(0.001, ctx.currentTime);

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.setValueAtTime(1450, ctx.currentTime);

      const delay = ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(0.42, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.32, ctx.currentTime);
      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.35, ctx.currentTime);

      this.musicMaster.connect(warmth);
      warmth.connect(ctx.destination);
      warmth.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wet);
      wet.connect(ctx.destination);
      this.musicChain = [this.musicMaster, warmth, delay, feedback, wet];
    }

    this.musicMaster.gain.cancelScheduledValues(ctx.currentTime);
    this.musicMaster.gain.setTargetAtTime(0.42, ctx.currentTime, 0.5);

    this.scheduleAmbientBar();
    this.musicTimer = setInterval(() => {
      if (!document.hidden) this.scheduleAmbientBar();
    }, 4200);
  }

  stopMusic() {
    this.musicEnabled = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicMaster) {
      this.musicMaster.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicMaster.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
      // Disconnect audio graph after fade-out so idle CPU drops to 0%
      this.stopCleanupTimer = setTimeout(() => {
        if (!this.musicEnabled) {
          this.musicChain.forEach((node) => {
            try { node.disconnect(); } catch (_) {}
          });
          this.musicChain = [];
          this.musicMaster = null;
        }
      }, 900);
    }
  }

  playPianoNote(freq, delaySec, duration, volume) {
    if (!this.ctx || !this.musicMaster || !this.musicEnabled) return;
    const now = this.ctx.currentTime + delaySec;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.14, now);

    // Soft piano envelope (gentle hammer attack, long dreamy decay)
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc1.connect(gain);
    osc2.connect(osc2Gain);
    osc2Gain.connect(gain);
    gain.connect(this.musicMaster);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.1);
    osc2.stop(now + duration + 0.1);
  }

  scheduleAmbientBar() {
    if (!this.musicEnabled) return;
    const chord = this.chords[this.chordStep % this.chords.length];
    this.chordStep++;

    // Gently arpeggiate warm left-hand felt piano chord
    chord.forEach((note, i) => {
      this.playPianoNote(note, i * 0.24, 4.4, 0.11);
    });

    // Occasional sparse high melody notes like nostalgic sandbox calm music
    const m1 = this.melodyPool[Math.floor(Math.random() * this.melodyPool.length)];
    this.playPianoNote(m1, 1.5, 3.2, 0.075);

    if (Math.random() > 0.35) {
      const m2 = this.melodyPool[Math.floor(Math.random() * this.melodyPool.length)];
      this.playPianoNote(m2, 2.85, 2.8, 0.06);
    }
  }
}
