import { Track } from './types';

export const TRACKS: Track[] = [
  {
    id: 'cybergrid',
    title: 'Cyber Grid Pulse',
    artist: 'AI Gen • Synth Core',
    description: 'A rhythmic, driving cybernetic bassline with neon synthwave leads.',
    genre: 'Synthwave',
    duration: '∞ (Live Loops)',
    bpm: 120,
    hue: 320, // Pink/purple glow
    tempo: 120,
  },
  {
    id: 'retrochip',
    title: 'Retro Chiptune Quest',
    artist: 'AI Gen • 8-Bit Hero',
    description: 'Upbeat, bouncy square-wave melodies that capture authentic retro-arcade vibes.',
    genre: 'Chiptune / Chiptrace',
    duration: '∞ (Live Loops)',
    bpm: 138,
    hue: 160, // Neo green glow
    tempo: 138,
  },
  {
    id: 'midnightrace',
    title: 'Midnight Neon Racer',
    artist: 'AI Gen • Dark Grid',
    description: 'A moody, slower space-synth drone with dramatic sweeping detuned oscillators.',
    genre: 'Darksynth',
    duration: '∞ (Live Loops)',
    bpm: 100,
    hue: 195, // Neon cyan/blue glow
    tempo: 100,
  },
];

class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private musicVolumeNode: GainNode | null = null;
  private sfxVolumeNode: GainNode | null = null;
  
  private curTrackIndex: number = 0;
  private isMusicPlaying: boolean = false;
  private loopIntervalId: any = null;
  private stepIndex: number = 0;
  private speedMultiplier: number = 1.0;
  
  // Track configurations values
  private currentTrackBPM: number = 120;
  
  // Volume settings (stored in state / local storage)
  private musicVolume: number = 0.5;
  private sfxVolume: number = 0.4;
  
  // Visualizer callback
  private audioStateCallback: ((playing: boolean, trackIndex: number) => void) | null = null;

  constructor() {
    // Lazy loaded initialization happens on first user interaction
  }

  public registerStateCallback(cb: (playing: boolean, trackIndex: number) => void) {
    this.audioStateCallback = cb;
  }

  private init() {
    if (this.ctx) return;
    
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AudioContextClass();
    
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.6;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.9, this.ctx.currentTime);

    this.musicVolumeNode = this.ctx.createGain();
    this.musicVolumeNode.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);

    this.sfxVolumeNode = this.ctx.createGain();
    this.sfxVolumeNode.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);

    // Audio node routing:
    // synthesizer & sampler -> musicVolumeNode -> masterGain -> analyser -> destination
    // sound effects -> sfxVolumeNode -> masterGain -> analyser -> destination
    
    this.musicVolumeNode.connect(this.masterGain);
    this.sfxVolumeNode.connect(this.masterGain);
    
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  public getAnalyser(): AnalyserNode | null {
    if (!this.ctx) {
      this.init();
    }
    return this.analyser;
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = vol;
    if (this.musicVolumeNode && this.ctx) {
      this.musicVolumeNode.gain.setValueAtTime(vol, this.ctx.currentTime);
    }
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = vol;
    if (this.sfxVolumeNode && this.ctx) {
      this.sfxVolumeNode.gain.setValueAtTime(vol, this.ctx.currentTime);
    }
  }

  public setSpeedMultiplier(multiplier: number) {
    // Increase tempo if snake gets faster, creating dynamic background music speed-up!
    this.speedMultiplier = multiplier;
  }

  public playTrack(index: number) {
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    if (this.isMusicPlaying && this.curTrackIndex === index) {
      return; // Already playing
    }

    this.stopPlayback();
    
    this.curTrackIndex = index;
    this.currentTrackBPM = TRACKS[index].bpm;
    this.isMusicPlaying = true;
    this.stepIndex = 0;

    const stepTimeSeconds = 60 / (this.currentTrackBPM * 2); // 8th note steps
    let nextStepTime = this.ctx.currentTime + 0.05;

    const runScheduler = () => {
      if (!this.isMusicPlaying || !this.ctx) return;
      
      const aheadWindow = 0.15; // Schedule 150ms in advance
      while (nextStepTime < this.ctx.currentTime + aheadWindow) {
        this.scheduleStep(this.stepIndex, nextStepTime, this.curTrackIndex);
        
        // Calculate dynamic step rate based on current speed multiplier
        const dynamicStepRate = stepTimeSeconds / this.speedMultiplier;
        nextStepTime += dynamicStepRate;
        this.stepIndex = (this.stepIndex + 1) % 16;
      }
      
      this.loopIntervalId = setTimeout(runScheduler, 30);
    };

    runScheduler();
    this.notifyState();
  }

  public togglePlayPause() {
    this.init();
    if (this.isMusicPlaying) {
      this.pauseMusic();
    } else {
      this.playTrack(this.curTrackIndex);
    }
  }

  public pauseMusic() {
    this.stopPlayback();
    this.isMusicPlaying = false;
    this.notifyState();
  }

  public nextTrack() {
    const nextIdx = (this.curTrackIndex + 1) % TRACKS.length;
    this.playTrack(nextIdx);
  }

  public prevTrack() {
    const prevIdx = (this.curTrackIndex - 1 + TRACKS.length) % TRACKS.length;
    this.playTrack(prevIdx);
  }

  private stopPlayback() {
    if (this.loopIntervalId) {
      clearTimeout(this.loopIntervalId);
      this.loopIntervalId = null;
    }
  }

  private notifyState() {
    if (this.audioStateCallback) {
      this.audioStateCallback(this.isMusicPlaying, this.curTrackIndex);
    }
  }

  /**
   * Generates a procedurally synthesized note scheduling pattern
   */
  private scheduleStep(step: number, time: number, trackIdx: number) {
    if (!this.ctx || !this.musicVolumeNode) return;

    if (trackIdx === 0) {
      // TRACK 1: Cyber Grid Pulse (Synthwave, heavy kick/snare and deep neon pluck)
      
      // Drum Beat Loop
      if (step % 4 === 0) {
        // Kick drum
        this.synthesizeKick(time);
      } else if (step % 8 === 4) {
        // Snare sweep
        this.synthesizeSnare(time);
      } else if (step % 2 === 1) {
        // Hi hat
        this.synthesizeHihat(time);
      }

      // Neon Bass melody line (A minor)
      // Notes: A1 (55Hz), A1, C2 (65Hz), C2, G1 (49Hz), G1, E1 (41.2Hz), G1
      const bassNotes = [55.00, 55.00, 65.41, 65.41, 48.99, 48.99, 41.20, 48.99];
      const bassFreq = bassNotes[(Math.floor(step / 2)) % bassNotes.length];
      if (step % 2 === 0) {
        this.synthesizeBassPulse(bassFreq, time, 0.22);
      }

      // Cosmic lead arpeggio
      // Notes in scale: A4 (440), C5 (523.25), E5 (659.25), G5 (783.99)
      const leadNotes = [440.00, 523.25, 659.25, 783.99, 659.25, 523.25, 783.99, 880.00];
      const leadFreq = leadNotes[step % leadNotes.length];
      
      // Keep arpeggio somewhat sparse to not clutter
      if (step % 4 === 0 || step % 4 === 1 || step % 8 === 6) {
        // Only play melody if it fits synthwave lead flow
        this.synthesizeLeadNote(leadFreq, time, 0.18, 'sawtooth');
      }

    } else if (trackIdx === 1) {
      // TRACK 2: Retro Chiptune Quest (Fast arcade upbeat tunes)
      
      // Arcade mini drum beats
      if (step % 8 === 0) {
        this.synthesizeKick(time);
      } else if (step % 8 === 4) {
        this.synthesizeChiptuneNoiseSnare(time);
      } else if (step % 2 === 1) {
        this.synthesizeHihat(time);
      }

      // Bouncy square-wave bass
      // Scale: B2 (123.47), D#3 (155.56), F#3 (185.00), E3 (164.81)
      const chipBassNotes = [123.47, 123.47, 155.56, 155.56, 185.00, 185.00, 164.81, 164.81];
      const chipBassFreq = chipBassNotes[(Math.floor(step / 2)) % chipBassNotes.length];
      if (step % 2 === 0) {
        this.synthesizeBassPulse(chipBassFreq, time, 0.15, 'triangle');
      }

      // Fast cute bubble melody
      // B4 (493.88), C#5 (554.37), D#5 (622.25), F#5 (739.99), G#5 (830.61)
      const chipMelody = [493.88, 622.25, 739.99, 830.61, 739.99, 622.25, 830.61, 987.77];
      const chipFreq = chipMelody[(step * 3) % chipMelody.length];
      
      if (step % 3 === 0) {
        this.synthesizeLeadNote(chipFreq, time * 1.001, 0.08, 'square');
      }

    } else if (trackIdx === 2) {
      // TRACK 3: Midnight Neon Racer (Darksynth atmosphere, deep sweeps)
      
      // Slow heavy heartbeat
      if (step === 0 || step === 8) {
        this.synthesizeHeavyKick(time);
      }
      if (step === 4 || step === 12) {
        this.synthesizeSnare(time, 0.25, 200); // lower snare
      }
      if (step % 4 === 2) {
        this.synthesizeHihat(time, 0.02);
      }

      // Heavy moody sub bass in D minor / Phrygian
      // D1 (36.71), Eb1 (38.89), G1 (49.00), A1 (55.00)
      const moodyBassNotes = [36.71, 36.71, 38.89, 38.89, 49.00, 49.00, 36.71, 55.00];
      const moodyBass = moodyBassNotes[Math.floor(step / 2) % moodyBassNotes.length];
      this.synthesizeBassPulse(moodyBass, time, 0.45, 'sawtooth');

      // Atmospheric sweeping synth
      // Play a slow sweeping pentatonic lead note
      // Scale: D4 (293.66), F4 (349.23), G4 (392.00), A4 (440.00)
      if (step % 8 === 0) {
        const leadScale = [293.66, 349.23, 392.00, 440.00];
        const chosenNote = leadScale[Math.floor(step / 8) % leadScale.length];
        this.synthesizePadSweep(chosenNote, time, 0.95);
      }
    }
  }

  // --- SOUND SYNTHESIZERS ---

  private synthesizeKick(time: number, customPitch = 150) {
    if (!this.ctx || !this.musicVolumeNode) return;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(customPitch, time);
    osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.12);

    gainNode.gain.setValueAtTime(0.8, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    osc.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);

    osc.start(time);
    osc.stop(time + 0.13);
  }

  private synthesizeHeavyKick(time: number) {
    if (!this.ctx || !this.musicVolumeNode) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(100, time);
    osc.frequency.exponentialRampToValueAtTime(20, time + 0.2);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(50, time);
    osc2.frequency.exponentialRampToValueAtTime(10, time + 0.15);

    gainNode.gain.setValueAtTime(1.0, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + 0.24);
    osc2.stop(time + 0.24);
  }

  private synthesizeSnare(time: number, duration = 0.15, bpFreq = 800) {
    if (!this.ctx || !this.musicVolumeNode) return;
    
    // Create white noise buffer
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    // Filter to give it retro arcade crunch
    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(bpFreq, time);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.4, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.01);

    noiseNode.connect(bandpass);
    bandpass.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);

    noiseNode.start(time);
    noiseNode.stop(time + duration);
  }

  private synthesizeChiptuneNoiseSnare(time: number) {
    if (!this.ctx || !this.musicVolumeNode) return;
    // Retro Snare is basically triangular or low resolution noise
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, time);
    osc.frequency.setValueAtTime(120, time + 0.02);
    osc.frequency.setValueAtTime(60, time + 0.05);

    gainNode.gain.setValueAtTime(0.6, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.07);

    osc.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  private synthesizeHihat(time: number, duration = 0.04) {
    if (!this.ctx || !this.musicVolumeNode) return;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(10000, time);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.18, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.005);

    noiseNode.connect(highpass);
    highpass.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);

    noiseNode.start(time);
    noiseNode.stop(time + duration);
  }

  private synthesizeBassPulse(freq: number, time: number, duration = 0.2, type: OscillatorType = 'sawtooth') {
    if (!this.ctx || !this.musicVolumeNode) return;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const lowpass = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(180, time);
    lowpass.frequency.exponentialRampToValueAtTime(80, time + duration);

    gainNode.gain.setValueAtTime(0.5, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.02);

    osc.connect(lowpass);
    lowpass.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);

    osc.start(time);
    osc.stop(time + duration);
  }

  private synthesizeLeadNote(freq: number, time: number, duration = 0.2, type: OscillatorType = 'sawtooth') {
    if (!this.ctx || !this.musicVolumeNode) return;
    const osc = this.ctx.createOscillator();
    const oscDetuned = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const highpass = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    oscDetuned.type = type;
    // Detuned sawtooth wave for super-saw neon effect!
    oscDetuned.frequency.setValueAtTime(freq * 1.01, time);

    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(300, time);

    gainNode.gain.setValueAtTime(0.15, time);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.02);

    osc.connect(highpass);
    oscDetuned.connect(highpass);
    highpass.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);

    osc.start(time);
    oscDetuned.start(time);
    osc.stop(time + duration);
    oscDetuned.stop(time + duration);
  }

  private synthesizePadSweep(freq: number, time: number, duration = 1.0) {
    if (!this.ctx || !this.musicVolumeNode) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gainNode = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 0.5, time); // sub harmonic

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(200, time);
    filter.frequency.exponentialRampToValueAtTime(800, time + duration * 0.5);
    filter.frequency.exponentialRampToValueAtTime(150, time + duration);

    gainNode.gain.setValueAtTime(0.0, time);
    gainNode.gain.linearRampToValueAtTime(0.18, time + duration * 0.2);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.05);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.musicVolumeNode);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + duration);
    osc2.stop(time + duration);
  }

  // --- GAME CONTEXT SFX SYNTHESIS ---

  public triggerSFX(type: 'eat' | 'crash' | 'move' | 'levelUp') {
    this.init();
    if (!this.ctx || !this.sfxVolumeNode) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;

    if (type === 'eat') {
      // Classic arcade collect coin sound: two rising square/triangle wave notes
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(783.99, now + 0.08); // G5

      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gainNode);
      gainNode.connect(this.sfxVolumeNode);

      osc.start(now);
      osc.stop(now + 0.25);

    } else if (type === 'crash') {
      // Downtrend sweep with noise explode
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.45);

      gainNode.gain.setValueAtTime(0.35, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gainNode);
      gainNode.connect(this.sfxVolumeNode);

      osc.start(now);
      osc.stop(now + 0.5);

      // Low explosion noise component
      const bufferSize = this.ctx.sampleRate * 0.35;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(200, now);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.4, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.sfxVolumeNode);

      noise.start(now);
      noise.stop(now + 0.38);

    } else if (type === 'move') {
      // Subtle fast tick so snake moving feels dynamic
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.02);

      gainNode.gain.setValueAtTime(0.03, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

      osc.connect(gainNode);
      gainNode.connect(this.sfxVolumeNode);

      osc.start(now);
      osc.stop(now + 0.03);
    } else if (type === 'levelUp') {
      // Joyful chord sweep
      const chord = [293.66, 369.99, 440.00, 587.33]; // D major notes D4, F#4, A4, D5
      chord.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gainNode = this.ctx!.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);

        gainNode.gain.setValueAtTime(0.12, now + idx * 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3 + idx * 0.05);

        osc.connect(gainNode);
        gainNode.connect(this.sfxVolumeNode!);

        osc.start(now + idx * 0.05);
        osc.stop(now + 0.45);
      });
    }
  }
}

// Singleton global export
export const audioEngine = new AudioEngine();
export default audioEngine;
