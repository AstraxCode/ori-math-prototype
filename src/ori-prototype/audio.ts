// THROW-AWAY PROTOTYPE: Web Audio API SFX synthesizer for 2D Ori Algebra

class OriAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensure();
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playJump(doubleJump = false): void {
    this.tone(doubleJump ? 360 : 240, doubleJump ? 680 : 480, 0.14, 'sine', 0.1);
  }

  playDash(): void {
    this.tone(520, 140, 0.16, 'triangle', 0.12);
  }

  playSlash(): void {
    this.tone(680, 190, 0.11, 'sawtooth', 0.08);
  }

  playBow(): void {
    this.tone(900, 420, 0.12, 'triangle', 0.09);
  }

  playSmash(): void {
    this.tone(180, 45, 0.25, 'sawtooth', 0.15);
  }

  playSkill(): void {
    this.tone(440, 880, 0.2, 'sine', 0.11);
    this.tone(660, 1120, 0.22, 'triangle', 0.07, 0.04);
  }

  playHit(): void {
    this.tone(240, 90, 0.09, 'square', 0.07);
  }

  playPlayerHurt(): void {
    this.tone(190, 70, 0.22, 'sawtooth', 0.14);
  }

  playCoinEarn(): void {
    this.tone(740, 980, 0.09, 'sine', 0.11, 0);
    this.tone(980, 1320, 0.14, 'sine', 0.11, 0.07);
  }

  playWrongAnswer(): void {
    this.tone(180, 120, 0.18, 'sawtooth', 0.11, 0);
    this.tone(140, 95, 0.22, 'sawtooth', 0.11, 0.12);
  }

  playGachaChime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.22, 'triangle', 0.1, i * 0.08);
    });
  }

  playUpgrade(): void {
    this.tone(440, 660, 0.12, 'triangle', 0.1, 0);
    this.tone(660, 880, 0.18, 'triangle', 0.1, 0.08);
  }

  playBossPhase(): void {
    this.tone(150, 55, 0.45, 'sawtooth', 0.16, 0);
    this.tone(300, 110, 0.45, 'square', 0.08, 0.05);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.28, 'sine', 0.12, i * 0.1);
    });
  }
}

export const oriAudio = new OriAudio();
