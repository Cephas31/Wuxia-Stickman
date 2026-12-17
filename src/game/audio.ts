type SoundKey =
  | 'punch'
  | 'kick'
  | 'block'
  | 'parry'
  | 'landing'
  | 'whoosh'
  | 'jump'
  | 'dash'
  | 'power'
  | 'ko'
  | 'clash'
  | 'guardBreak';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private loaded = false;

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.loaded) {
      this.loaded = true;
      const el = new Audio('/audio/battle.ogg');
      el.loop = true;
      el.preload = 'auto';
      this.musicEl = el;
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Layered realistic martial arts foley synthesis:
   * punch/kick combine sub-bass chest thud + snappy midrange flesh/leather transient + air crack.
   */
  public playSfx(key: SoundKey, enabled: boolean, volume = 0.55): void {
    if (!enabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);

    switch (key) {
      case 'punch': {
        this.toneDrop(ctx, master, now, 138, 46, 0.11, 0.9, 'sine');
        this.noiseBurst(ctx, master, now, 0.055, 1300, 'bandpass', 1.4, 0.65);
        this.toneDrop(ctx, master, now, 280, 95, 0.045, 0.35, 'triangle');
        break;
      }
      case 'kick': {
        this.toneDrop(ctx, master, now, 112, 36, 0.16, 1.05, 'sine');
        this.noiseBurst(ctx, master, now, 0.085, 920, 'bandpass', 1.1, 0.8);
        this.toneDrop(ctx, master, now, 210, 62, 0.075, 0.45, 'triangle');
        break;
      }
      case 'block': {
        this.toneDrop(ctx, master, now, 195, 85, 0.08, 0.55, 'triangle');
        this.noiseBurst(ctx, master, now, 0.06, 1900, 'lowpass', 0.9, 0.45);
        break;
      }
      case 'parry': {
        this.toneDrop(ctx, master, now, 255, 95, 0.065, 0.7, 'triangle');
        this.toneDrop(ctx, master, now, 150, 52, 0.075, 0.65, 'sine');
        this.noiseBurst(ctx, master, now, 0.045, 2300, 'bandpass', 1.1, 0.55);
        this.noiseBurst(ctx, master, now + 0.024, 0.04, 1650, 'lowpass', 0.9, 0.4);
        break;
      }
      case 'clash': {
        this.toneDrop(ctx, master, now, 980, 420, 0.18, 0.5, 'sawtooth');
        this.toneDrop(ctx, master, now, 1620, 900, 0.15, 0.35, 'sine');
        this.noiseBurst(ctx, master, now, 0.07, 2600, 'bandpass', 1.5, 0.5);
        break;
      }
      case 'guardBreak': {
        this.toneDrop(ctx, master, now, 620, 140, 0.24, 0.65, 'sawtooth');
        this.toneDrop(ctx, master, now, 1480, 520, 0.16, 0.45, 'triangle');
        this.toneDrop(ctx, master, now, 110, 38, 0.22, 0.85, 'sine');
        this.noiseBurst(ctx, master, now, 0.18, 2200, 'highpass', 1.2, 0.65);
        break;
      }
      case 'whoosh': {
        this.noiseBurst(ctx, master, now, 0.1, 780, 'bandpass', 2.2, 0.28);
        break;
      }
      case 'dash': {
        this.noiseBurst(ctx, master, now, 0.14, 1150, 'bandpass', 1.6, 0.42);
        this.toneDrop(ctx, master, now, 220, 110, 0.09, 0.2, 'sine');
        break;
      }
      case 'jump': {
        this.noiseBurst(ctx, master, now, 0.09, 640, 'lowpass', 1.0, 0.28);
        this.toneDrop(ctx, master, now, 145, 240, 0.09, 0.22, 'sine');
        break;
      }
      case 'landing': {
        this.toneDrop(ctx, master, now, 92, 34, 0.13, 0.65, 'sine');
        this.noiseBurst(ctx, master, now, 0.07, 460, 'lowpass', 0.8, 0.38);
        break;
      }
      case 'power': {
        this.toneDrop(ctx, master, now, 160, 440, 0.36, 0.45, 'sawtooth');
        this.toneDrop(ctx, master, now, 95, 42, 0.28, 0.6, 'sine');
        this.noiseBurst(ctx, master, now, 0.28, 1200, 'bandpass', 1.2, 0.45);
        break;
      }
      case 'ko': {
        this.toneDrop(ctx, master, now, 125, 28, 0.55, 1.1, 'sine');
        this.noiseBurst(ctx, master, now, 0.22, 720, 'lowpass', 0.9, 0.75);
        break;
      }
    }
  }

  private toneDrop(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    f0: number,
    f1: number,
    dur: number,
    amp: number,
    type: OscillatorType
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    dur: number,
    freq: number,
    filterType: BiquadFilterType,
    q: number,
    amp: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  public syncMusic(active: boolean, level: number): void {
    if (!this.musicEl) return;
    // Gentle background music level so punch/kick impacts stay crisp and prominent
    const targetVol = Math.max(0, Math.min(1, level)) * 0.26;
    this.musicEl.volume = targetVol;
    if (active && level > 0.01) {
      if (this.musicEl.paused) {
        void this.musicEl.play().catch(() => {
          // Wait for user interaction
        });
      }
    } else if (!this.musicEl.paused) {
      this.musicEl.pause();
    }
  }

  public dispose(): void {
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.src = '';
      this.musicEl = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
