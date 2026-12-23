import type { GameEvent } from "../game/types";

/** Every sound is synthesised, so there are no audio files to download. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  constructor(public muted: boolean) {}

  /** Browsers only allow audio after a tap or key press, so call this from one. */
  unlock(): void {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.out = this.ctx.createGain();
        this.out.gain.value = this.muted ? 0 : 0.5;
        this.out.connect(this.ctx.destination);
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null; // No audio on this device: play silently.
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  handle(e: GameEvent): void {
    if (!this.ctx || this.muted) return;
    switch (e.type) {
      case "throw":
        this.hiss(0.13, 900, 2600, 0.16);
        break;
      case "hit": {
        this.thud(0.5);
        const note = [0, 2, 4, 7, 9][(e.streak - 1) % 5]! + 12 * Math.min(2, Math.floor((e.streak - 1) / 5));
        this.tone(392 * 2 ** (note / 12), 0.16, 0.16, 0.02);
        break;
      }
      case "crack":
        this.thud(0.4);
        this.tone(220, 0.08, 0.12);
        break;
      case "cocoa":
        this.thud(0.4);
        this.tone(233, 0.2, 0.16, 0.03);
        this.tone(175, 0.35, 0.16, 0.2);
        break;
      case "power":
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 0.14, i * 0.07));
        break;
      case "block":
        this.thud(0.6);
        this.tone(880, 0.12, 0.14);
        break;
      case "land":
        this.thud(0.18);
        break;
      case "windup":
        this.tone(330, 0.12, 0.08, 0, 520);
        break;
      case "splat":
        this.thud(1);
        this.hiss(0.4, 700, 200, 0.35);
        break;
      case "count":
        this.tone(e.value ? 440 : 880, e.value ? 0.12 : 0.35, 0.18);
        break;
      case "tick":
        this.tone(660, 0.07, 0.12);
        break;
      case "over":
        [784, 659, 523, 1047].forEach((f, i) => this.tone(f, i === 3 ? 0.6 : 0.2, 0.16, i * 0.14));
        break;
    }
  }

  private tone(freq: number, length: number, volume: number, delay = 0, slideTo = freq): void {
    const ctx = this.ctx!;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.linearRampToValueAtTime(slideTo, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(this.out!);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  private hiss(length: number, from: number, to: number, volume: number, type: BiquadFilterType = "bandpass"): void {
    const ctx = this.ctx!;
    const at = ctx.currentTime;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = this.noise;
    filter.type = type;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(this.out!);
    source.start(at, Math.random() * 0.5, length);
  }

  private thud(volume: number): void {
    this.hiss(0.16, 1500, 180, volume, "lowpass");
  }
}
