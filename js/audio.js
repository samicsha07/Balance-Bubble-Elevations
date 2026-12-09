(function () {
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          this.ctx = new AudioCtx();
        } catch (e) {
          return null;
        }
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _tone({ freq = 440, endFreq = null, duration = 0.12, type = "sine", gain = 0.12, delay = 0 }) {
      const ctx = this._ensureCtx();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      vol.gain.setValueAtTime(0.0001, now);
      vol.gain.linearRampToValueAtTime(gain, now + 0.015);
      vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(vol);
      vol.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    click() {
      this._tone({ freq: 520, endFreq: 680, duration: 0.06, type: "triangle", gain: 0.08 });
    }

    levelStart() {
      this._tone({ freq: 440, endFreq: 554.37, duration: 0.14, type: "sine", gain: 0.09, delay: 0 });
      this._tone({ freq: 554.37, endFreq: 659.25, duration: 0.16, type: "sine", gain: 0.09, delay: 0.06 });
    }

    balanceSafe() {
      this._tone({ freq: 587.33, endFreq: 880, duration: 0.14, type: "sine", gain: 0.09 });
    }

    stabilize() {
      this._tone({ freq: 392, endFreq: 523.25, duration: 0.18, type: "sine", gain: 0.11, delay: 0 });
      this._tone({ freq: 523.25, endFreq: 783.99, duration: 0.22, type: "triangle", gain: 0.1, delay: 0.07 });
    }

    impact() {
      this._tone({ freq: 240, endFreq: 95, duration: 0.16, type: "triangle", gain: 0.16 });
    }

    pop() {
      this._tone({ freq: 620, endFreq: 110, duration: 0.18, type: "sine", gain: 0.2 });
      this._tone({ freq: 320, endFreq: 75, duration: 0.22, type: "sawtooth", gain: 0.08, delay: 0.03 });
    }

    deliver() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone({ freq: n, duration: 0.18, type: "triangle", gain: 0.1, delay: idx * 0.07 });
      });
    }

    levelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        this._tone({ freq: n, duration: 0.25, type: "sine", gain: 0.12, delay: idx * 0.09 });
      });
    }

    gameOver() {
      const notes = [392, 349.23, 293.66, 220];
      notes.forEach((n, idx) => {
        this._tone({ freq: n, duration: 0.22, type: "triangle", gain: 0.11, delay: idx * 0.1 });
      });
    }
  }

  window.SoundFX = new SoundFX();
})();
