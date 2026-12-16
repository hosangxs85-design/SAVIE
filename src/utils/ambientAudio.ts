// Generative warm ambient piano engine for built-in tracks + HTML5 Audio support for user MP3s

const PIANO_SEQUENCES: number[][] = [
  // Track 0: Gentle nostalgic piano arpeggio (C major / A minor)
  [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 174.61, 220.0, 261.63, 349.23],
  // Track 1: Warm Mariage d'Amour-inspired minor arpeggio (G minor / Eb)
  [196.0, 293.66, 349.23, 466.16, 349.23, 293.66, 155.56, 233.08, 311.13, 392.0, 311.13, 233.08, 174.61, 261.63, 349.23, 440.0],
  // Track 2: Calm pentatonic rain piano
  [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66, 220.0, 261.63, 293.66, 392.0, 329.63, 261.63],
];

class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private presetIdx = 0;
  private audioEl: HTMLAudioElement | null = null;
  private playing = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playNote(freq: number) {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.065, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.5);
    osc2.stop(now + 1.5);
  }

  startBuiltin(presetIndex: number) {
    this.stop();
    this.presetIdx = presetIndex % PIANO_SEQUENCES.length;
    this.playing = true;
    this.ensureContext();
    const seq = PIANO_SEQUENCES[this.presetIdx];
    this.playNote(seq[this.step % seq.length]);
    this.step++;
    this.timer = window.setInterval(() => {
      if (!this.playing) return;
      const notes = PIANO_SEQUENCES[this.presetIdx];
      this.playNote(notes[this.step % notes.length]);
      this.step++;
    }, 520);
  }

  startUrl(url: string, onEnded?: () => void) {
    this.stop();
    this.playing = true;
    const el = new Audio(url);
    el.loop = false;
    el.volume = 0.65;
    if (onEnded) {
      el.addEventListener('ended', onEnded);
    }
    void el.play().catch(() => {
      // autoplay restriction handled gracefully
    });
    this.audioEl = el;
  }

  stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
      this.audioEl = null;
    }
  }
}

export const ambientMusic = new AmbientMusicEngine();
