class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playFlip() {
    this.tone(440, 0.08, 'triangle', 0.07);
    this.tone(660, 0.11, 'sine', 0.05, 0.03);
  }

  playZoom() {
    this.tone(587.33, 0.09, 'sine', 0.06);
    this.tone(880, 0.12, 'sine', 0.04, 0.04);
  }

  playHint() {
    this.tone(523.25, 0.12, 'triangle', 0.06);
    this.tone(659.25, 0.14, 'triangle', 0.06, 0.07);
  }

  playWrong() {
    this.tone(220, 0.14, 'sawtooth', 0.04);
    this.tone(175, 0.18, 'sawtooth', 0.04, 0.08);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.08, idx * 0.08);
    });
  }

  playLose() {
    const notes = [349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.tone(n, 0.2, 'sine', 0.07, idx * 0.12);
    });
  }

  playTimerTick(urgent = false) {
    if (urgent) {
      this.tone(980, 0.055, 'triangle', 0.065);
      this.tone(1240, 0.045, 'sine', 0.04, 0.045);
    } else {
      this.tone(720, 0.035, 'triangle', 0.03);
    }
  }

  playTimerWarning() {
    this.tone(880, 0.11, 'triangle', 0.075);
    this.tone(880, 0.14, 'triangle', 0.075, 0.14);
  }

  playTimeoutAlarm() {
    this.tone(520, 0.15, 'sawtooth', 0.055, 0);
    this.tone(392, 0.18, 'sawtooth', 0.055, 0.17);
    this.tone(311, 0.28, 'sawtooth', 0.06, 0.36);
  }

  playTeamScore() {
    this.tone(587.33, 0.1, 'triangle', 0.07, 0);
    this.tone(880, 0.16, 'triangle', 0.08, 0.07);
  }

  playIntervalChime() {
    this.tone(783.99, 0.14, 'triangle', 0.075, 0);
    this.tone(1046.5, 0.22, 'sine', 0.075, 0.11);
  }
}

export const soundEngine = new SoundEngine();
