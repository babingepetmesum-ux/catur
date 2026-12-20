/**
 * Chess Sound Engine with Master Limiter & User Volume Level (1 - 10)
 */
(function () {
  "use strict";

  const VOL_STORAGE_KEY = "mysatpam_volume_v1";
  const MUTE_STORAGE_KEY = "mysatpam_muted_v1";

  function loadStoredVolume() {
    try {
      const raw = Number(localStorage.getItem(VOL_STORAGE_KEY));
      if (Number.isInteger(raw) && raw >= 1 && raw <= 10) return raw;
    } catch (_) {}
    return 7;
  }

  function loadStoredMuted() {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.volume = loadStoredVolume(); // 1 .. 10
      this.muted = loadStoredMuted();
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this._applyMasterGain();
      return this.ctx;
    }

    _computeMasterGain() {
      if (this.muted) return 0;
      const lvl = Math.max(1, Math.min(10, Number(this.volume) || 7));
      // Normalized perceived loudness curve: 1 -> 0.22, 5 -> 0.85, 7 -> 1.25, 10 -> 2.15 (safely limited)
      return 0.14 + Math.pow(lvl / 10, 1.35) * 2.0;
    }

    _applyMasterGain() {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this._computeMasterGain(), this.ctx.currentTime);
      }
    }

    getVolume() {
      return this.volume;
    }

    setVolume(level, playPreview = false) {
      const clamped = Math.max(1, Math.min(10, Math.round(Number(level) || 7)));
      this.volume = clamped;
      this.muted = false;
      try {
        localStorage.setItem(VOL_STORAGE_KEY, String(clamped));
        localStorage.setItem(MUTE_STORAGE_KEY, "0");
      } catch (_) {}
      this._applyMasterGain();
      if (playPreview) this.playVolumeTick();
      return this.volume;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? "1" : "0");
      } catch (_) {}
      this._applyMasterGain();
      return this.muted;
    }

    _tone(freq, duration, type = "triangle", gainVal = 0.42, delay = 0, endFreq = null) {
      const ctx = this._ensureCtx();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    _woodClick(pitch = 220, punch = 0.55, delay = 0) {
      this._tone(pitch, 0.065, "triangle", punch, delay, pitch * 0.42);
      this._tone(pitch * 1.9, 0.025, "sine", punch * 0.45, delay, pitch * 0.7);
    }

    playVolumeTick() {
      this._woodClick(310, 0.48, 0);
    }

    playMove(moveObj) {
      if (!moveObj) return;
      if (moveObj.flags && (moveObj.flags.includes("c") || moveObj.flags.includes("e"))) {
        this._woodClick(195, 0.72, 0);
        this._tone(340, 0.085, "sawtooth", 0.34, 0.015, 130);
      } else if (moveObj.flags && (moveObj.flags.includes("k") || moveObj.flags.includes("q"))) {
        this._woodClick(250, 0.58, 0);
        this._woodClick(310, 0.58, 0.075);
      } else {
        this._woodClick(235, 0.58, 0);
      }
    }

    playCheck() {
      this._tone(620, 0.14, "sine", 0.52, 0, 560);
      this._tone(480, 0.17, "triangle", 0.46, 0.075, 420);
    }

    playNotify() {
      this._tone(523.25, 0.1, "sine", 0.42, 0);
      this._tone(659.25, 0.14, "sine", 0.44, 0.08);
    }

    playGameOver() {
      this._tone(392, 0.16, "triangle", 0.48, 0);
      this._tone(494, 0.16, "triangle", 0.5, 0.12);
      this._tone(587.33, 0.28, "triangle", 0.56, 0.24);
    }
  }

  window.ChessSound = new SoundFX();
})();
