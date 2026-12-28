// Procedural Web Audio API soundtrack synthesizer + Web Speech API voiceover preview.
// Zero external MP3 dependencies, works offline, and streams directly into MediaRecorder.

export class ReelAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.streamDest = null;
    this.schedulerId = null;
    this.isPlaying = false;
    this.muted = false;
    this.mood = 'lofi';
    this.step = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.28;
      this.masterGain.connect(this.ctx.destination);
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.streamDest);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  getAudioStream() {
    this.ensureContext();
    return this.streamDest ? this.streamDest.stream : null;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.04);
    }
    if (muted) {
      this.stopVoice();
    }
  }

  setMood(mood) {
    this.mood = mood;
    if (this.isPlaying) {
      this.stopMusic();
      if (mood !== 'none') this.startMusic(mood);
    }
  }

  startMusic(mood = this.mood, forExport = false) {
    this.mood = mood;
    this.stopMusic();
    if (mood === 'none') return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    // For export we always send audio into streamDest even if user preview was muted
    if (forExport && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.32, ctx.currentTime, 0.02);
    }

    this.isPlaying = true;
    this.step = 0;

    const bpm = mood === 'urban' ? 104 : mood === 'epic' ? 90 : 80;
    const stepMs = (60 / bpm / 2) * 1000; // eighth notes

    const trigger = () => {
      if (!this.isPlaying || !this.ctx) return;
      const now = this.ctx.currentTime;
      const s = this.step % 16;
      const bar = Math.floor(this.step / 16) % 4;

      if (mood === 'lofi') {
        const chords = [
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [261.63, 329.63, 392.0, 493.88], // Cmaj7
          [196.0, 246.94, 293.66, 392.0], // G6
        ];
        if (s === 0) this.playPad(chords[bar], now, 1.8, 0.09);
        if (s === 0 || s === 6 || s === 10) this.playKick(now, 0.22);
        if (s === 4 || s === 12) this.playSoftSnare(now, 0.08);
        if (s % 2 === 1) this.playHat(now, 0.028);
      } else if (mood === 'urban') {
        const bass = [110.0, 110.0, 130.81, 98.0];
        if (s === 0 || s === 3 || s === 8 || s === 11) this.playKick(now, 0.3);
        if (s === 4 || s === 12) this.playSoftSnare(now, 0.14);
        this.playHat(now, s % 2 === 0 ? 0.045 : 0.026);
        if (s === 0 || s === 6 || s === 10) {
          this.playBass(bass[bar], now, 0.32, 0.16);
        }
      } else if (mood === 'epic') {
        const chords = [
          [146.83, 220.0, 293.66, 349.23], // Dm
          [116.54, 174.61, 233.08, 293.66], // Bb
          [130.81, 196.0, 261.63, 329.63], // C
          [110.0, 164.81, 220.0, 261.63], // Am
        ];
        if (s === 0) this.playPad(chords[bar], now, 2.2, 0.11);
        if (s === 0 || s === 8) this.playKick(now, 0.18);
        const arp = chords[bar][s % 4] * 2;
        if (s % 2 === 0) this.playPluck(arp, now, 0.22, 0.065);
      }

      this.step += 1;
    };

    trigger();
    this.schedulerId = window.setInterval(trigger, stepMs);
  }

  stopMusic() {
    this.isPlaying = false;
    if (this.schedulerId) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.06);
    }
  }

  playPad(freqs, time, dur, gainPeak) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gainPeak, time + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    filter.connect(g);
    g.connect(this.masterGain);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  playPluck(freq, time, dur, gainPeak) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  playBass(freq, time, dur, gainPeak) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  playKick(time, gainPeak) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);
    g.gain.setValueAtTime(gainPeak, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  playSoftSnare(time, gainPeak) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(time);
  }

  playHat(time, gainPeak) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.03);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(time);
  }

  // Optional Spanish voiceover preview using browser Web Speech API
  speakScene(text, enabled) {
    if (!enabled || this.muted || !('speechSynthesis' in window)) return;
    this.stopVoice();
    const clean = String(text || '').trim();
    if (!clean) return;
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      const voices = window.speechSynthesis.getVoices();
      const esVoice = voices.find((v) => v.lang.toLowerCase().startsWith('es'));
      if (esVoice) utter.voice = esVoice;
      utter.lang = esVoice?.lang || 'es-ES';
      utter.rate = 1.06;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis unavailability
    }
  }

  stopVoice() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}
