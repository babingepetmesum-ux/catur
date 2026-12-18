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
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _tone(freq, duration, type = "triangle", gainVal = 0.14, delay = 0) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playMove(moveObj) {
      if (!moveObj) return;
      if (moveObj.flags && (moveObj.flags.includes("c") || moveObj.flags.includes("e"))) {
        this._tone(190, 0.09, "sawtooth", 0.13);
        this._tone(120, 0.08, "triangle", 0.12, 0.03);
      } else if (moveObj.flags && (moveObj.flags.includes("k") || moveObj.flags.includes("q"))) {
        this._tone(260, 0.07, "triangle", 0.12);
        this._tone(320, 0.07, "triangle", 0.12, 0.06);
      } else {
        this._tone(240, 0.065, "triangle", 0.12);
      }
    }

    playCheck() {
      this._tone(540, 0.12, "sine", 0.15);
      this._tone(420, 0.14, "sine", 0.12, 0.07);
    }

    playGameOver() {
      this._tone(392, 0.14, "triangle", 0.13, 0);
      this._tone(494, 0.14, "triangle", 0.13, 0.11);
      this._tone(587, 0.24, "triangle", 0.15, 0.22);
    }
  }

  window.ChessSound = new SoundFX();
})();
