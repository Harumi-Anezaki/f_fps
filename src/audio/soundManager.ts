import type { WeaponId } from '../config/gameTypes';

export class SoundManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private volume = 0.7;

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(sampleRate * 0.4), sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public playGunshot(weaponId: WeaponId, distanceRatio = 0): void {
    if (!this.ctx || !this.noiseBuffer || this.volume <= 0.01) return;
    const atten = Math.max(0, 1 - distanceRatio);
    if (atten <= 0.04) return;
    const now = this.ctx.currentTime;

    if (weaponId === 'fists') {
      this.playTone(130, 60, 0.08, 'triangle', 0.16 * atten);
      return;
    }

    const isHeavy = weaponId === 'sr_kar' || weaponId === 'awm_drop' || weaponId === 'sg_m870';
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      weaponId === 'awm_drop' ? 480 : isHeavy ? 650 : weaponId === 'smg_uz' ? 1600 : 1050,
      now,
    );
    filter.Q.setValueAtTime(isHeavy ? 0.65 : 1.1, now);

    const gain = this.ctx.createGain();
    const dur = weaponId === 'awm_drop' ? 0.34 : isHeavy ? 0.24 : weaponId === 'smg_uz' ? 0.09 : 0.14;
    const peak = this.volume * (weaponId === 'awm_drop' ? 0.55 : isHeavy ? 0.44 : 0.28) * atten;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur);

    this.playTone(isHeavy ? 140 : 185, 42, isHeavy ? 0.16 : 0.08, 'sawtooth', 0.18 * atten);
  }

  public playHitmarker(headshot: boolean): void {
    this.playTone(headshot ? 1680 : 1120, headshot ? 960 : 720, headshot ? 0.09 : 0.055, 'triangle', 0.24);
  }

  public playReload(): void {
    this.playTone(520, 310, 0.06, 'square', 0.1);
    setTimeout(() => this.playTone(680, 920, 0.07, 'square', 0.1), 160);
  }

  public playPickup(): void {
    this.playTone(620, 940, 0.09, 'sine', 0.14);
  }

  public playHealComplete(): void {
    this.playTone(440, 880, 0.24, 'sine', 0.16);
  }

  public playExplosion(): void {
    if (!this.ctx || !this.noiseBuffer || this.volume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(this.volume * 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.4);
    this.playTone(95, 28, 0.36, 'sawtooth', 0.3);
  }

  public playZoneBeep(): void {
    this.playTone(880, 660, 0.12, 'sine', 0.14);
  }

  public playVictory(): void {
    this.playTone(523, 523, 0.14, 'triangle', 0.2);
    setTimeout(() => this.playTone(659, 659, 0.14, 'triangle', 0.2), 140);
    setTimeout(() => this.playTone(784, 1046, 0.34, 'triangle', 0.24), 280);
  }

  public updateVehicleEngine(active: boolean, speedRatio: number): void {
    if (!this.ctx) return;
    if (!active || this.volume <= 0.01) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (!this.engineOsc || !this.engineGain) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    }
    const clamped = Math.max(0, Math.min(1, speedRatio));
    this.engineOsc.frequency.setTargetAtTime(52 + clamped * 95, this.ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(this.volume * (0.04 + clamped * 0.06), this.ctx.currentTime, 0.08);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volScale: number,
  ): void {
    if (!this.ctx || this.volume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    gain.gain.setValueAtTime(this.volume * volScale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }
}
