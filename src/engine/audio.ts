class MatchAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdRunning = false;
  private muted = false;
  private volume = 0.7;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  startCrowd(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.crowdRunning) return;
    try {
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.8;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.65;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.08;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start();

      this.crowdFilter = filter;
      this.crowdGain = gain;
      this.crowdRunning = true;
    } catch {
      // ignore audio failures on restricted devices
    }
  }

  stopCrowd(): void {
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
  }

  resumeCrowd(): void {
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.2);
    } else {
      this.startCrowd();
    }
  }

  crowdExcitement(level: number, duration = 2.4): void {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter) return;
    const now = this.ctx.currentTime;
    const peakGain = Math.min(0.42, 0.09 + level * 0.3);
    const peakFreq = 520 + level * 780;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setTargetAtTime(peakGain, now, 0.12);
    this.crowdGain.gain.setTargetAtTime(0.08, now + duration, 0.8);
    this.crowdFilter.frequency.cancelScheduledValues(now);
    this.crowdFilter.frequency.setTargetAtTime(peakFreq, now, 0.18);
    this.crowdFilter.frequency.setTargetAtTime(520, now + duration, 0.9);
  }

  whistle(kind: 'short' | 'double' | 'fulltime' = 'short'): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const blast = (offset: number, dur: number, freq = 2680) => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + offset;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      lfo.frequency.value = 34;
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.025);
      gain.gain.setValueAtTime(0.14, now + Math.max(0.03, dur - 0.04));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
    };
    if (kind === 'short') blast(0, 0.34);
    else if (kind === 'double') {
      blast(0, 0.24);
      blast(0.32, 0.42);
    } else {
      blast(0, 0.22);
      blast(0.3, 0.22);
      blast(0.62, 0.72, 2600);
    }
  }

  kick(power = 0.6): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.2, Math.min(1, power));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const pitchJitter = 0.92 + Math.random() * 0.16;
    osc.frequency.setValueAtTime((135 + p * 55) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    gain.gain.setValueAtTime(0.24 * p, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  postHit(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(410, now);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.28);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  goalRoar(): void {
    this.crowdExcitement(1.0, 3.6);
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Brief celebratory brass-like chord swell
    const freqs = [261.6, 329.6, 392.0];
    const now = this.ctx.currentTime;
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.025, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.15);
    });
  }
}

export const matchAudio = new MatchAudioEngine();
