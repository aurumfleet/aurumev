"use client";

/**
 * Procedural 4-layer Web Audio API winter blizzard synthesizer.
 * Syncs wind bass roar, stereo air rush, mountain howling whistle, and
 * icy frost shimmer directly to live visual gust intensity (60fps, zero external MP3s).
 */
export class WinterWindAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private bassGain: GainNode | null = null;
  private rushFilterL: BiquadFilterNode | null = null;
  private rushFilterR: BiquadFilterNode | null = null;
  private rushGain: GainNode | null = null;
  private howlFilter: BiquadFilterNode | null = null;
  private howlGain: GainNode | null = null;
  private frostFilter: BiquadFilterNode | null = null;
  private frostGain: GainNode | null = null;
  private sources: AudioBufferSourceNode[] = [];
  private isEnabled = false;
  private lastCrystalAt = 0;

  private ensureGraph(): boolean {
    if (typeof window === "undefined") return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    if (this.ctx) return true;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // 5-second seamless pink/brownish noise buffer for organic natural air turbulence
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 5;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
        data[i] = Math.max(-0.95, Math.min(0.95, pink));
      }
      // Seamless loop crossfade tail into head
      const fadeSamples = Math.min(2048, Math.floor(length / 10));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const head = data[i];
        const tail = data[length - fadeSamples + i];
        data[i] = head * t + tail * (1 - t);
      }
    }

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.02;
    compressor.release.value = 0.25;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    this.masterGain = masterGain;

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    const createLoopSource = (offsetSec: number) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.start(0, offsetSec % 4.5);
      this.sources.push(src);
      return src;
    };

    // Layer 1: Deep Arctic sub-wind roar
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = "lowpass";
    bassFilter.frequency.value = 140;
    bassFilter.Q.value = 0.9;
    const bassGain = ctx.createGain();
    bassGain.gain.value = 0.24;
    createLoopSource(0).connect(bassFilter);
    bassFilter.connect(bassGain).connect(compressor);
    this.bassFilter = bassFilter;
    this.bassGain = bassGain;

    // Layer 2: Wide stereo rushing blizzard air (L/R slightly offset frequencies)
    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);
    const rushFilterL = ctx.createBiquadFilter();
    rushFilterL.type = "bandpass";
    rushFilterL.frequency.value = 340;
    rushFilterL.Q.value = 1.6;
    const rushFilterR = ctx.createBiquadFilter();
    rushFilterR.type = "bandpass";
    rushFilterR.frequency.value = 410;
    rushFilterR.Q.value = 1.8;
    const rushGain = ctx.createGain();
    rushGain.gain.value = 0.22;

    createLoopSource(1.1).connect(splitter);
    splitter.connect(rushFilterL, 0);
    splitter.connect(rushFilterR, 1);
    rushFilterL.connect(merger, 0, 0);
    rushFilterR.connect(merger, 0, 1);
    merger.connect(rushGain).connect(compressor);
    this.rushFilterL = rushFilterL;
    this.rushFilterR = rushFilterR;
    this.rushGain = rushGain;

    // Layer 3: Sharp winter mountain howling whistle on strong gusts
    const howlFilter = ctx.createBiquadFilter();
    howlFilter.type = "bandpass";
    howlFilter.frequency.value = 560;
    howlFilter.Q.value = 16;
    const howlGain = ctx.createGain();
    howlGain.gain.value = 0;
    createLoopSource(2.3).connect(howlFilter);
    howlFilter.connect(howlGain).connect(compressor);
    this.howlFilter = howlFilter;
    this.howlGain = howlGain;

    // Layer 4: High crystalline spindrift snow-hiss texture
    const frostFilter = ctx.createBiquadFilter();
    frostFilter.type = "highpass";
    frostFilter.frequency.value = 3600;
    const frostGain = ctx.createGain();
    frostGain.gain.value = 0.03;
    createLoopSource(3.4).connect(frostFilter);
    frostFilter.connect(frostGain).connect(compressor);
    this.frostFilter = frostFilter;
    this.frostGain = frostGain;

    return true;
  }

  public async enable(): Promise<boolean> {
    if (!this.ensureGraph() || !this.ctx || !this.masterGain) return false;
    try {
      if (this.ctx.state === "suspended") {
        await this.ctx.resume();
      }
      this.isEnabled = true;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.42, now, 0.35);
      return this.ctx.state === "running";
    } catch {
      return false;
    }
  }

  public disable(): void {
    this.isEnabled = false;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0, now, 0.2);
  }

  public get active(): boolean {
    return this.isEnabled && this.ctx?.state === "running";
  }

  public updateWind(gustStrength: number, windX: number, elapsed: number): void {
    if (!this.isEnabled || !this.ctx || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime;
    const g = Math.max(0, Math.min(1, gustStrength));
    const speedFactor = Math.min(1, Math.abs(windX) / 300);

    // 1. Sub roar deepens & swells with gust force
    if (this.bassFilter && this.bassGain) {
      this.bassFilter.frequency.setTargetAtTime(110 + g * 240, now, 0.12);
      this.bassGain.gain.setTargetAtTime(0.18 + g * 0.42, now, 0.12);
    }

    // 2. Stereo air rush sweeps pitch with speed & subtle organic L/R flutter
    if (this.rushFilterL && this.rushFilterR && this.rushGain) {
      const lWave = Math.sin(elapsed * 1.4) * 55;
      const rWave = Math.cos(elapsed * 1.7) * 65;
      this.rushFilterL.frequency.setTargetAtTime(240 + g * 680 + lWave, now, 0.1);
      this.rushFilterR.frequency.setTargetAtTime(290 + g * 760 + rWave, now, 0.1);
      this.rushGain.gain.setTargetAtTime(0.14 + g * 0.44, now, 0.12);
    }

    // 3. Howling whistle rises sharply only during real high gusts ("tej hawa")
    if (this.howlFilter && this.howlGain) {
      const howlPower = Math.pow(Math.max(0, g - 0.34) / 0.66, 1.85);
      const whistleFreq =
        460 + g * 680 + Math.sin(elapsed * 2.4) * 95 + speedFactor * 120;
      this.howlFilter.frequency.setTargetAtTime(whistleFreq, now, 0.08);
      this.howlFilter.Q.setTargetAtTime(14 + howlPower * 10, now, 0.1);
      this.howlGain.gain.setTargetAtTime(howlPower * 0.24, now, 0.1);
    }

    // 4. High icy spindrift crackle/shimmer intensifies as wind whips snow off drifts
    if (this.frostFilter && this.frostGain) {
      this.frostFilter.frequency.setTargetAtTime(4200 - g * 1200, now, 0.12);
      this.frostGain.gain.setTargetAtTime(0.018 + g * 0.095, now, 0.12);
    }

    // 5. Occasional whisper-soft crystalline ice chime harmonic on peak blizzard gusts
    if (g > 0.78 && elapsed - this.lastCrystalAt > 3.2) {
      this.lastCrystalAt = elapsed;
      this.triggerIceCrystalChime(now);
    }
  }

  private triggerIceCrystalChime(now: number): void {
    if (!this.ctx || !this.masterGain) return;
    const notes = [2093, 2349.3, 2637, 3135.9, 3520];
    const freq = notes[Math.floor(Math.random() * notes.length)];

    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.016, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(env).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  public destroy(): void {
    this.isEnabled = false;
    for (const src of this.sources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped buffer source
      }
    }
    this.sources = [];
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
